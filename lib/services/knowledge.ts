import type { KnowledgeColumn, KnowledgeDoc, KnowledgeTable, PrismaClient } from "@prisma/client";
import { getEmbedder } from "../ai/embed";
import { recordUsage } from "../ai/usage";
import { AppError } from "../i18n/errors";
import { ForbiddenError, hasPermission } from "../permissions";
import { loadMatrix, type Actor } from "./context";


export class KnowledgeError extends AppError {}

export const COLUMN_TYPES = ["text", "number", "select", "checkbox", "url", "date", "md"] as const;
export type ColumnType = (typeof COLUMN_TYPES)[number];
export type ColumnInput = { name: string; type?: string; options?: string[] };
export type Status = "private" | "proposed" | "alliance";

export const LIMITS = { tablesPerUser: 100, columns: 40, rowsPerCall: 500, rowsPerTable: 5000, cell: 2000, md: 20_000, docsPerUser: 1000 } as const;
/** Standard-Basis jeder neuen Tabelle: zwei Achsen (Bezeichnung + Wert). */
export const DEFAULT_COLUMNS: ColumnInput[] = [{ name: "Name", type: "text" }, { name: "Wert", type: "text" }];

// ───────── Rechte ─────────

export async function canManage(db: PrismaClient, actor: Actor) {
  return hasPermission(actor.role, "knowledge.manage", await loadMatrix(db));
}
async function requireUse(db: PrismaClient, actor: Actor) {
  if (!hasPermission(actor.role, "ai.advice", await loadMatrix(db))) throw new ForbiddenError("err.perm.missing", { perm: "ai.advice" });
}
type Owned = { ownerId: string; status: string };
/** Sehen: Besitzer, Allianz-Einträge für alle Nutzer mit ai.advice, Vorschläge zusätzlich für knowledge.manage. */
export async function canSee(db: PrismaClient, actor: Actor, x: Owned) {
  if (x.ownerId === actor.id || x.status === "alliance") return true;
  return x.status === "proposed" && (await canManage(db, actor));
}
/** Bearbeiten: privat/vorgeschlagen → Besitzer; Allianz → knowledge.manage (Besitzer bleibt Autor). */
export async function canEdit(db: PrismaClient, actor: Actor, x: Owned) {
  if (x.status !== "alliance" && x.ownerId === actor.id) return true;
  return canManage(db, actor);
}

async function loadTable(db: PrismaClient, actor: Actor, id: number, edit = false) {
  const t = await db.knowledgeTable.findUnique({ where: { id }, include: { columns: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } } });
  if (!t || !(await canSee(db, actor, t))) throw new KnowledgeError("err.notFound");
  if (edit && !(await canEdit(db, actor, t))) throw new ForbiddenError("err.knowledge.noEdit");
  return t;
}

// ───────── Werte ─────────

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

/** Wert für eine Spalte normalisieren; null = leer. */
export function normalizeCell(col: Pick<KnowledgeColumn, "type" | "options">, raw: unknown): string | number | boolean | null {
  if (raw === null || raw === undefined || raw === "") return null;
  switch (col.type) {
    case "number": {
      if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
      let s = String(raw).replace(/[\s\u00a0\u202f]/g, "");
      // Englische Tausender (Web-Quellen): 1,234,567 oder 1,234.5 → Kommas entfernen; sonst deutsch (1.234,5 / 2,5)
      if (/^-?\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(s) || /^-?\d{1,3}(,\d{3})+\.\d+$/.test(s)) s = s.replace(/,/g, "");
      else s = s.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
      const n = Number(s);
      return Number.isFinite(n) ? n : null;
    }
    case "checkbox":
      return raw === true || /^(true|1|yes|ja|x|oui|✓)$/i.test(String(raw).trim());
    case "url": {
      const s = String(raw).trim();
      return /^https?:\/\/\S+$/i.test(s) ? clip(s, 500) : null;
    }
    case "date": {
      const s = String(raw).trim();
      return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
    }
    case "select": {
      const s = clip(String(raw).trim(), 100);
      return s || null;
    }
    default:
      return clip(String(raw), LIMITS.cell);
  }
}

const normType = (t?: string): ColumnType => (COLUMN_TYPES as readonly string[]).includes(t ?? "") ? (t as ColumnType) : "text";
const normName = (n: string) => n.trim().replace(/\s+/g, " ").slice(0, 60);

// ───────── Tabellen ─────────

export async function createTable(db: PrismaClient, actor: Actor, input: { title: string; description?: string; columns?: ColumnInput[]; byAi?: boolean }) {
  await requireUse(db, actor);
  const title = input.title.trim().slice(0, 120);
  if (title.length < 2) throw new KnowledgeError("err.knowledge.title");
  if ((await db.knowledgeTable.count({ where: { ownerId: actor.id } })) >= LIMITS.tablesPerUser) throw new KnowledgeError("err.knowledge.limit");
  const cols = dedupeColumns(input.columns?.length ? input.columns : DEFAULT_COLUMNS).slice(0, LIMITS.columns);
  const t = await db.knowledgeTable.create({
    data: {
      ownerId: actor.id, title, description: (input.description ?? "").trim().slice(0, 2000), createdByAi: !!input.byAi,
      columns: { create: cols.map((c, i) => ({ name: c.name, type: normType(c.type), options: (c.options ?? []).slice(0, 50).map((o) => clip(String(o), 100)), sortOrder: i })) },
    },
    include: { columns: true },
  });
  await reindexTable(db, t.id);
  return t;
}

function dedupeColumns(cols: ColumnInput[]): ColumnInput[] {
  const seen = new Set<string>();
  return cols.map((c) => ({ ...c, name: normName(c.name) })).filter((c) => c.name && !seen.has(c.name.toLowerCase()) && seen.add(c.name.toLowerCase()));
}

export async function updateTable(db: PrismaClient, actor: Actor, id: number, patch: { title?: string; description?: string }) {
  await loadTable(db, actor, id, true);
  await db.knowledgeTable.update({ where: { id }, data: { ...(patch.title?.trim() ? { title: patch.title.trim().slice(0, 120) } : {}), ...(patch.description !== undefined ? { description: patch.description.trim().slice(0, 2000) } : {}) } });
  await reindexTable(db, id);
}

export async function deleteTable(db: PrismaClient, actor: Actor, id: number) {
  const t = await loadTable(db, actor, id, true);
  const rows = await db.knowledgeRow.findMany({ where: { tableId: id }, select: { id: true } });
  const docs = await db.knowledgeDoc.findMany({ where: { tableId: id }, select: { id: true } });
  await db.$executeRaw`DELETE FROM "MemoryDoc" WHERE ("sourceType" = 'kb_table' AND "sourceId" = ${t.id}) OR ("sourceType" = 'kb_row' AND "sourceId" = ANY(${rows.map((r) => r.id)}::int[])) OR ("sourceType" = 'kb_doc' AND "sourceId" = ANY(${docs.map((d) => d.id)}::int[]))`;
  await db.knowledgeDoc.deleteMany({ where: { tableId: id } });
  await db.knowledgeTable.delete({ where: { id } });
  await db.aiSkill.findMany({ where: { tableIds: { has: id } } }).then((ss) => Promise.all(ss.map((s) => db.aiSkill.update({ where: { id: s.id }, data: { tableIds: s.tableIds.filter((x) => x !== id) } }))));
}

export async function addColumns(db: PrismaClient, actor: Actor, tableId: number, cols: ColumnInput[]) {
  const t = await loadTable(db, actor, tableId, true);
  const have = new Set(t.columns.map((c) => c.name.toLowerCase()));
  const fresh = dedupeColumns(cols).filter((c) => !have.has(c.name.toLowerCase()));
  if (t.columns.length + fresh.length > LIMITS.columns) throw new KnowledgeError("err.knowledge.limit");
  const max = t.columns.reduce((m, c) => Math.max(m, c.sortOrder), -1);
  for (const [i, c] of fresh.entries()) await db.knowledgeColumn.create({ data: { tableId, name: c.name, type: normType(c.type), options: (c.options ?? []).slice(0, 50), sortOrder: max + 1 + i } });
  await reindexTable(db, tableId);
  return fresh.length;
}

export async function deleteColumn(db: PrismaClient, actor: Actor, columnId: number) {
  const c = await db.knowledgeColumn.findUnique({ where: { id: columnId } });
  if (!c) throw new KnowledgeError("err.notFound");
  const t = await loadTable(db, actor, c.tableId, true);
  if (t.columns.length <= 1) throw new KnowledgeError("err.knowledge.lastColumn");
  await db.knowledgeDoc.deleteMany({ where: { columnId } });
  await db.knowledgeColumn.delete({ where: { id: columnId } });
  await reindexTable(db, c.tableId);
}

export type RowInput = Record<string, unknown>;

/** Was add_knowledge_rows nicht übernommen hat (Rückmeldung an die KI statt stillem Verwerfen). */
export type AddRowsReport = { skipped: number; unknownColumns: string[]; rejected: { row: number; column: string; value: unknown }[] };

/** Werte per Spaltenname oder -id zuordnen; MD-Spalten werden zu angehefteten Markdown-Seiten. */
function splitCells(cols: KnowledgeColumn[], input: RowInput, report?: AddRowsReport, rowIndex = 0) {
  const byKey = new Map<string, KnowledgeColumn>();
  for (const c of cols) { byKey.set(c.name.toLowerCase(), c); byKey.set(String(c.id), c); }
  const cells: Record<string, string | number | boolean> = {};
  const md: { col: KnowledgeColumn; body: string }[] = [];
  for (const [k, v] of Object.entries(input)) {
    const col = byKey.get(k.trim().toLowerCase());
    if (!col) { if (report && report.unknownColumns.length < 50 && !report.unknownColumns.includes(k)) report.unknownColumns.push(k); continue; }
    if (col.type === "md") { if (v !== null && v !== undefined && String(v).trim()) md.push({ col, body: clip(String(v), LIMITS.md) }); continue; }
    const n = normalizeCell(col, v);
    if (n !== null) cells[String(col.id)] = n;
    else if (report && v !== null && v !== undefined && v !== "" && report.rejected.length < 200) report.rejected.push({ row: rowIndex, column: col.name, value: v });
  }
  return { cells, md };
}

const rowTitle = (t: { title: string }, cols: KnowledgeColumn[], cells: Record<string, unknown>) => {
  const first = cols.find((c) => c.type !== "md" && cells[String(c.id)] !== undefined);
  return `${t.title}: ${first ? String(cells[String(first.id)]) : "…"}`.slice(0, 200);
};

/**
 * Bis zu 500 Zeilen auf einmal (KI oder Mensch). Alles in einer Transaktion mit zwei Sammel-Inserts:
 * bricht etwas ab, entsteht keine halbe Tabelle (sonst legt die KI beim Wiederholen Dubletten an).
 */
export async function addRows(db: PrismaClient, actor: Actor, tableId: number, rows: RowInput[], report?: AddRowsReport) {
  const t = await loadTable(db, actor, tableId, true);
  if (rows.length > LIMITS.rowsPerCall) throw new KnowledgeError("err.knowledge.tooManyRows", { max: LIMITS.rowsPerCall });
  const prepared = rows.map((raw, i) => splitCells(t.columns, raw && typeof raw === "object" ? raw : {}, report, i)).filter((p) => Object.keys(p.cells).length || p.md.length);
  if (report) report.skipped += rows.length - prepared.length;
  const ids = await db.$transaction(async (tx) => {
    const count = await tx.knowledgeRow.count({ where: { tableId } });
    if (count + prepared.length > LIMITS.rowsPerTable) throw new KnowledgeError("err.knowledge.limit");
    const last = await tx.knowledgeRow.findFirst({ where: { tableId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    const base = (last?.sortOrder ?? 0) + 1;
    if (!prepared.length) return [];
    const created = await tx.knowledgeRow.createManyAndReturn({ data: prepared.map((p, i) => ({ tableId, cells: p.cells, sortOrder: base + i, createdBy: actor.id })), select: { id: true, sortOrder: true } });
    const idByOrder = new Map(created.map((r) => [r.sortOrder, r.id]));
    const docs = prepared.flatMap((p, i) => p.md.map((m) => ({ ownerId: t.ownerId, status: t.status, title: `${rowTitle(t, t.columns, p.cells)} · ${m.col.name}`, body: m.body, tableId, rowId: idByOrder.get(base + i)!, columnId: m.col.id })));
    if (docs.length) await tx.knowledgeDoc.createMany({ data: docs });
    await tx.knowledgeTable.update({ where: { id: tableId }, data: { updatedAt: new Date() } });
    return prepared.map((_, i) => idByOrder.get(base + i)!);
  }, { timeout: 60_000 });
  await reindexRows(db, tableId, ids);
  return ids;
}

/** Zeile ändern (nur übergebene Spalten; leerer Wert löscht die Zelle). */
export async function updateRow(db: PrismaClient, actor: Actor, rowId: number, input: RowInput) {
  const r = await db.knowledgeRow.findUnique({ where: { id: rowId } });
  if (!r) throw new KnowledgeError("err.notFound");
  const t = await loadTable(db, actor, r.tableId, true);
  const { cells, md } = splitCells(t.columns, input);
  const next: Record<string, unknown> = { ...(r.cells as Record<string, unknown>) };
  const byKey = new Map(t.columns.flatMap((c) => [[c.name.toLowerCase(), c] as const, [String(c.id), c] as const]));
  for (const k of Object.keys(input)) {
    const c = byKey.get(k.trim().toLowerCase());
    if (!c) continue;
    if (c.type === "md") { if (!String(input[k] ?? "").trim()) await db.knowledgeDoc.deleteMany({ where: { rowId, columnId: c.id } }); continue; }
    if (cells[String(c.id)] === undefined) delete next[String(c.id)];
  }
  Object.assign(next, cells);
  await db.knowledgeRow.update({ where: { id: rowId }, data: { cells: next as object } });
  for (const m of md) {
    const title = `${rowTitle(t, t.columns, next)} · ${m.col.name}`;
    await db.knowledgeDoc.upsert({ where: { rowId_columnId: { rowId, columnId: m.col.id } }, create: { ownerId: t.ownerId, status: t.status, title, body: m.body, tableId: t.id, rowId, columnId: m.col.id }, update: { body: m.body, title } });
  }
  await reindexRows(db, t.id, [rowId]);
}

export async function deleteRow(db: PrismaClient, actor: Actor, rowId: number) {
  const r = await db.knowledgeRow.findUnique({ where: { id: rowId } });
  if (!r) throw new KnowledgeError("err.notFound");
  await loadTable(db, actor, r.tableId, true);
  const docs = await db.knowledgeDoc.findMany({ where: { rowId }, select: { id: true } });
  await db.$executeRaw`DELETE FROM "MemoryDoc" WHERE ("sourceType" = 'kb_row' AND "sourceId" = ${rowId}) OR ("sourceType" = 'kb_doc' AND "sourceId" = ANY(${docs.map((d) => d.id)}::int[]))`;
  await db.knowledgeDoc.deleteMany({ where: { rowId } });
  await db.knowledgeRow.delete({ where: { id: rowId } });
}

export type TableView = KnowledgeTable & { columns: KnowledgeColumn[]; rows: { id: number; cells: Record<string, unknown>; docs: Record<string, { id: number; body: string }> }[]; total: number; editable: boolean };

export async function getTable(db: PrismaClient, actor: Actor, id: number, opts: { offset?: number; limit?: number } = {}): Promise<TableView> {
  const t = await loadTable(db, actor, id);
  const take = Math.max(1, Math.min(1000, opts.limit ?? 200));
  const [rows, total, docs] = await Promise.all([
    db.knowledgeRow.findMany({ where: { tableId: id }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], skip: Math.max(0, opts.offset ?? 0), take }),
    db.knowledgeRow.count({ where: { tableId: id } }),
    db.knowledgeDoc.findMany({ where: { tableId: id, rowId: { not: null } }, select: { id: true, rowId: true, columnId: true, body: true } }),
  ]);
  const byRow = new Map<number, Record<string, { id: number; body: string }>>();
  for (const d of docs) { const m = byRow.get(d.rowId!) ?? {}; m[String(d.columnId)] = { id: d.id, body: d.body }; byRow.set(d.rowId!, m); }
  return { ...t, rows: rows.map((r) => ({ id: r.id, cells: r.cells as Record<string, unknown>, docs: byRow.get(r.id) ?? {} })), total, editable: await canEdit(db, actor, t) };
}

export type KnowledgeIndex = { tables: (KnowledgeTable & { rows: number; columns: number })[]; docs: KnowledgeDoc[]; proposals: { tables: KnowledgeTable[]; docs: KnowledgeDoc[]; skills: { id: number; name: string; ownerId: string; proposalNote: string }[] } };

/** Übersicht: eigene + Allianz-Tabellen/-Seiten; Vorschläge für knowledge.manage. */
export async function listKnowledge(db: PrismaClient, actor: Actor): Promise<KnowledgeIndex> {
  const manage = await canManage(db, actor);
  const vis = { OR: [{ ownerId: actor.id }, { status: "alliance" }] };
  const [tables, docs] = await Promise.all([
    db.knowledgeTable.findMany({ where: vis, orderBy: { updatedAt: "desc" }, include: { _count: { select: { rows: true, columns: true } } } }),
    db.knowledgeDoc.findMany({ where: { ...vis, rowId: null }, orderBy: { updatedAt: "desc" } }),
  ]);
  const proposals = manage
    ? { tables: await db.knowledgeTable.findMany({ where: { status: "proposed" } }), docs: await db.knowledgeDoc.findMany({ where: { status: "proposed", rowId: null } }), skills: await db.aiSkill.findMany({ where: { status: "proposed" }, select: { id: true, name: true, ownerId: true, proposalNote: true } }) }
    : { tables: [], docs: [], skills: [] };
  return { tables: tables.map(({ _count, ...t }) => ({ ...t, rows: _count.rows, columns: _count.columns })), docs, proposals };
}

export async function proposalCount(db: PrismaClient, actor: Actor) {
  if (!(await canManage(db, actor))) return 0;
  const [a, b, c] = await Promise.all([db.knowledgeTable.count({ where: { status: "proposed" } }), db.knowledgeDoc.count({ where: { status: "proposed", rowId: null } }), db.aiSkill.count({ where: { status: "proposed" } })]);
  return a + b + c;
}

// ───────── Markdown-Seiten (Wiki) ─────────

export async function writeDoc(db: PrismaClient, actor: Actor, input: { id?: number; title: string; body: string; byAi?: boolean }) {
  await requireUse(db, actor);
  const title = input.title.trim().slice(0, 200);
  if (title.length < 2) throw new KnowledgeError("err.knowledge.title");
  const body = clip(input.body, LIMITS.md);
  if (input.id) {
    const d = await db.knowledgeDoc.findUnique({ where: { id: input.id } });
    if (!d || !(await canSee(db, actor, d))) throw new KnowledgeError("err.notFound");
    if (!(await canEdit(db, actor, d))) throw new ForbiddenError("err.knowledge.noEdit");
    await db.knowledgeDoc.update({ where: { id: d.id }, data: { title, body } });
    if (d.rowId && d.tableId) await reindexRows(db, d.tableId, [d.rowId]); else await reindexDoc(db, d.id);
    return d.id;
  }
  if ((await db.knowledgeDoc.count({ where: { ownerId: actor.id } })) >= LIMITS.docsPerUser) throw new KnowledgeError("err.knowledge.limit");
  const d = await db.knowledgeDoc.create({ data: { ownerId: actor.id, title, body, createdByAi: !!input.byAi } });
  await reindexDoc(db, d.id);
  return d.id;
}

export async function getDoc(db: PrismaClient, actor: Actor, id: number) {
  const d = await db.knowledgeDoc.findUnique({ where: { id } });
  if (!d) return null;
  const owner = d.tableId ? await db.knowledgeTable.findUnique({ where: { id: d.tableId } }) : null;
  const scope = owner ?? d;
  if (!(await canSee(db, actor, scope))) return null;
  return { ...d, editable: await canEdit(db, actor, scope), table: owner };
}

export async function deleteDoc(db: PrismaClient, actor: Actor, id: number) {
  const d = await db.knowledgeDoc.findUnique({ where: { id } });
  if (!d || d.rowId) throw new KnowledgeError("err.notFound");
  if (!(await canEdit(db, actor, d))) throw new ForbiddenError("err.knowledge.noEdit");
  await db.$executeRaw`DELETE FROM "MemoryDoc" WHERE "sourceType" = 'kb_doc' AND "sourceId" = ${id}`;
  await db.knowledgeDoc.delete({ where: { id } });
}

// ───────── Vorschlag → Allianz ─────────

export type ProposalKind = "table" | "doc" | "skill";

/** Besitzer schlägt vor (z. B. „Noch keine Allianz-Daten zu X“). Admins/Moderatoren mit knowledge.manage übernehmen oder lehnen ab. */
export async function propose(db: PrismaClient, actor: Actor, kind: ProposalKind, id: number, note: string) {
  const data = { status: "proposed", proposalNote: note.trim().slice(0, 500), proposedAt: new Date() };
  const where = { id, ownerId: actor.id, status: "private" };
  const n = kind === "table" ? await db.knowledgeTable.updateMany({ where, data }) : kind === "doc" ? await db.knowledgeDoc.updateMany({ where: { ...where, rowId: null }, data }) : await db.aiSkill.updateMany({ where, data });
  if (!n.count) throw new KnowledgeError("err.knowledge.proposeOwn");
  if (kind === "table") await db.knowledgeDoc.updateMany({ where: { tableId: id }, data: { status: "proposed" } });
}

export async function decide(db: PrismaClient, actor: Actor, kind: ProposalKind, id: number, accept: boolean) {
  if (!(await canManage(db, actor))) throw new ForbiddenError("err.perm.missing", { perm: "knowledge.manage" });
  const status = accept ? "alliance" : "private";
  const where = { id, status: "proposed" };
  const n = kind === "table" ? await db.knowledgeTable.updateMany({ where, data: { status } }) : kind === "doc" ? await db.knowledgeDoc.updateMany({ where, data: { status } }) : await db.aiSkill.updateMany({ where, data: { status } });
  if (!n.count) throw new KnowledgeError("err.notFound");
  if (kind === "table") { await db.knowledgeDoc.updateMany({ where: { tableId: id }, data: { status } }); await reindexTable(db, id); }
  if (kind === "doc") await reindexDoc(db, id);
}

// ───────── Gedächtnis (Embedding) ─────────
// Wissen schreibt direkt (ohne RLS-Rolle): Allianz-Einträge sind global (ownerId NULL), private gehören dem Besitzer der Tabelle.
// Gelesen wird weiter ausschließlich über die RLS-geschützte Suche in memory.ts.

type MemEntry = { sourceType: "kb_table" | "kb_row" | "kb_doc"; sourceId: number; title: string; body: string; ownerId: string | null };

async function writeMemory(db: PrismaClient, entries: MemEntry[], usageUser: string | null) {
  if (!entries.length) return;
  const ids: number[] = [];
  for (const e of entries) {
    const scope = e.ownerId ? "user" : "global";
    const r = await db.$queryRaw<{ id: number }[]>`
      INSERT INTO "MemoryDoc" ("ownerId", "scope", "sourceType", "sourceId", "title", "body", "updatedAt")
      VALUES (${e.ownerId}, ${scope}, ${e.sourceType}, ${e.sourceId}, ${e.title.slice(0, 300)}, ${e.body.slice(0, 4000)}, now())
      ON CONFLICT ("sourceType", "sourceId") DO UPDATE SET "ownerId" = EXCLUDED."ownerId", "scope" = EXCLUDED."scope", "title" = EXCLUDED."title", "body" = EXCLUDED."body", "updatedAt" = now(), "embedding" = NULL, "embedModel" = NULL, "embeddedAt" = NULL
      RETURNING "id"`;
    if (r[0]) ids.push(r[0].id);
  }
  const embedder = getEmbedder();
  if (!embedder) return;
  try {
    const docs = await db.$queryRaw<{ id: number; title: string; body: string }[]>`SELECT "id", "title", "body" FROM "MemoryDoc" WHERE "id" = ANY(${ids}::int[])`;
    for (let i = 0; i < docs.length; i += 64) {
      const batch = docs.slice(i, i + 64);
      const res = await embedder.embed(batch.map((d) => `${d.title}\n${d.body}`), "document");
      await recordUsage(db, { userId: usageUser, feature: "embed", model: res.model, usage: { input_tokens: res.tokens, output_tokens: 0 } });
      for (const [j, d] of batch.entries()) if (res.vectors[j]?.length) await db.$executeRaw`UPDATE "MemoryDoc" SET "embedding" = ${res.vectors[j]}::float8[], "embedModel" = ${res.model}, "embeddedAt" = now() WHERE "id" = ${d.id}`;
    }
  } catch (e) {
    console.error("[knowledge] Einbetten fehlgeschlagen", e);
  }
}

const memOwner = (x: { ownerId: string; status: string }) => (x.status === "alliance" ? null : x.ownerId);

function cellText(c: KnowledgeColumn, v: unknown) {
  return v === undefined || v === null ? "" : c.type === "checkbox" ? (v ? "yes" : "no") : String(v);
}

/** Tabelle (Kopf) und alle Zeilen neu ins Gedächtnis schreiben. */
export async function reindexTable(db: PrismaClient, id: number) {
  const t = await db.knowledgeTable.findUnique({ where: { id }, include: { columns: { orderBy: { sortOrder: "asc" } } } });
  if (!t) return;
  const count = await db.knowledgeRow.count({ where: { tableId: id } });
  await writeMemory(db, [{ sourceType: "kb_table", sourceId: t.id, ownerId: memOwner(t), title: `table: ${t.title}`, body: `${t.description}\ncolumns: ${t.columns.map((c) => `${c.name} (${c.type})`).join(", ")}\nrows: ${count}\ntable_id: ${t.id}` }], t.ownerId);
  const rows = await db.knowledgeRow.findMany({ where: { tableId: id }, select: { id: true } });
  await reindexRows(db, id, rows.map((r) => r.id));
}

export async function reindexRows(db: PrismaClient, tableId: number, rowIds: number[]) {
  if (!rowIds.length) return;
  const t = await db.knowledgeTable.findUnique({ where: { id: tableId }, include: { columns: { orderBy: { sortOrder: "asc" } } } });
  if (!t) return;
  const rows = await db.knowledgeRow.findMany({ where: { id: { in: rowIds } } });
  const docs = await db.knowledgeDoc.findMany({ where: { rowId: { in: rowIds } } });
  const entries: MemEntry[] = rows.map((r) => {
    const cells = r.cells as Record<string, unknown>;
    const md = docs.filter((d) => d.rowId === r.id).map((d) => `${t.columns.find((c) => c.id === d.columnId)?.name ?? "md"}: ${d.body.slice(0, 1500)}`);
    return { sourceType: "kb_row", sourceId: r.id, ownerId: memOwner(t), title: rowTitle(t, t.columns, cells), body: [...t.columns.filter((c) => c.type !== "md").map((c) => `${c.name}: ${cellText(c, cells[String(c.id)])}`).filter((x) => !x.endsWith(": ")), ...md, `table_id: ${t.id}, row_id: ${r.id}`].join("; ") };
  });
  await writeMemory(db, entries, t.ownerId);
}

export async function reindexDoc(db: PrismaClient, id: number) {
  const d = await db.knowledgeDoc.findUnique({ where: { id } });
  if (!d || d.rowId) return;
  await writeMemory(db, [{ sourceType: "kb_doc", sourceId: d.id, ownerId: memOwner(d), title: `doc: ${d.title}`, body: `${d.body}\ndoc_id: ${d.id}` }], d.ownerId);
}

/** Kompakte Markdown-Ansicht einer Tabelle (für KI und Skills), max. `limit` Zeilen. */
export async function tableMarkdown(db: PrismaClient, actor: Actor, id: number, limit = 100): Promise<string> {
  const t = await getTable(db, actor, id, { limit });
  const cols = t.columns;
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const head = `### ${t.title} (table_id ${t.id}, ${t.status}, ${t.total} rows)\n${t.description}\n| row_id | ${cols.map((c) => `${esc(c.name)} (${c.type})`).join(" | ")} |\n|---|${cols.map(() => "---").join("|")}|`;
  const rows = t.rows.map((r) => `| ${r.id} | ${cols.map((c) => esc(c.type === "md" ? (r.docs[String(c.id)]?.body.slice(0, 200) ?? "") : cellText(c, r.cells[String(c.id)]))).join(" | ")} |`);
  return [head, ...rows, t.total > t.rows.length ? `… ${t.total - t.rows.length} more rows (use offset)` : ""].filter(Boolean).join("\n");
}
