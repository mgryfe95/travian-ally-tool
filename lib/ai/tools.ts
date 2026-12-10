import type Anthropic from "@anthropic-ai/sdk";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { benefitsMarkdown, rowsToEffects } from "../gamedata/effects";
import { compareLosses } from "../gamedata/losses";
import { translate, type Locale, type MessageKey } from "../i18n";
import { effectLabelKey } from "../gamedata/effects";
import { searchMemoryHybrid } from "../services/memory";
import { addColumns, addRows, COLUMN_TYPES, type AddRowsReport, createTable, getDoc, listKnowledge, propose, tableMarkdown, updateRow, writeDoc } from "../services/knowledge";
import type { Actor } from "../services/context";
import { env } from "../env";

/** Werkzeuge des KI-Chats: nur lesend, immer im Namen des angemeldeten Nutzers. */
export const CHAT_TOOLS: Anthropic.Tool[] = [
  ...knowledgeTools(),
  {
    name: "list_buildings",
    description: "List all buildings in the game data (name, max level, category). Use to find the exact building name before get_building.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_building",
    description: "Full level table of one building from the game data: cost (wood, clay, iron, crop), build time at this server's speed and all effects per level with the change to the previous level. Use for any question about levels, costs, benefits or comparisons.",
    input_schema: { type: "object", properties: { name: { type: "string", description: "Building name in German or English, e.g. 'Granary' or 'Kornspeicher'" }, from_level: { type: "integer" }, to_level: { type: "integer" } }, required: ["name"], additionalProperties: false },
  },
  {
    name: "get_units",
    description: "Unit table of a tribe from the game data: attack, defence vs infantry/cavalry, speed (fields/h), crop upkeep, total training cost (sum of all resources), training time. Without tribe: all tribes.",
    input_schema: { type: "object", properties: { tribe: { type: "string", description: "romans, teutons, gauls, egyptians, huns, spartans, vikings (or German names)" } }, additionalProperties: false },
  },
  {
    name: "compare_battle_losses",
    description: "Who sacrificed more? Converts the losses of both sides of one of the player's incidents (from the battle report) into resources (total training cost) and lost crop upkeep. Without incident_id: the latest incident with losses.",
    input_schema: { type: "object", properties: { incident_id: { type: "integer" } }, additionalProperties: false },
  },
  {
    name: "search_memory",
    description: "Search the player's knowledge (earlier incidents, clarified reports, chats, feedback on suggestions) for more context.",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"], additionalProperties: false },
  },
];

function knowledgeTools(): Anthropic.Tool[] {
  const colSchema = { type: "object", properties: { name: { type: "string" }, type: { type: "string", enum: [...COLUMN_TYPES] }, options: { type: "array", items: { type: "string" } } }, required: ["name"], additionalProperties: false };
  return [
    { name: "list_knowledge", description: "List knowledge tables and wiki pages the player can see (own private ones and alliance-wide ones), with ids, row counts and status. Check here before searching the web or creating a new table.", input_schema: { type: "object", properties: {}, additionalProperties: false } },
    { name: "get_knowledge_table", description: "Read a knowledge table as markdown (columns with types, rows with row_id). Use offset for more than 200 rows.", input_schema: { type: "object", properties: { table_id: { type: "integer" }, offset: { type: "integer" } }, required: ["table_id"], additionalProperties: false } },
    { name: "read_knowledge_doc", description: "Read a wiki page (markdown) by doc_id.", input_schema: { type: "object", properties: { doc_id: { type: "integer" } }, required: ["doc_id"], additionalProperties: false } },
    { name: "create_knowledge_table", description: "Create a new PRIVATE knowledge table for the player. Only after the player agreed. Give meaningful columns (types: text, number, select, checkbox, url, date, md = markdown page per row). Add a url column 'Source' when data comes from the web.", input_schema: { type: "object", properties: { title: { type: "string" }, description: { type: "string" }, columns: { type: "array", items: colSchema } }, required: ["title", "columns"], additionalProperties: false } },
    { name: "add_knowledge_columns", description: "Add columns to a table the player may edit.", input_schema: { type: "object", properties: { table_id: { type: "integer" }, columns: { type: "array", items: colSchema } }, required: ["table_id", "columns"], additionalProperties: false } },
    { name: "add_knowledge_rows", description: "Add up to 500 rows at once. Each row is an object {column name: value} using the exact column names from create_knowledge_table / get_knowledge_table. For md columns the value is the markdown text of the row's page. Numbers as JSON numbers, dates as YYYY-MM-DD, urls with https://. The result lists skipped rows, unknown columns and rejected values – fix them with update_knowledge_row or add_knowledge_columns.", input_schema: { type: "object", properties: { table_id: { type: "integer" }, rows: { type: "array", items: { type: "object", additionalProperties: true } } }, required: ["table_id", "rows"], additionalProperties: false } },
    { name: "update_knowledge_row", description: "Change cells of one row ({column name: value}; empty string clears).", input_schema: { type: "object", properties: { row_id: { type: "integer" }, cells: { type: "object", additionalProperties: true } }, required: ["row_id", "cells"], additionalProperties: false } },
    { name: "write_knowledge_doc", description: "Create (or update with doc_id) a markdown wiki page in the player's knowledge: explanations, how-tos, summaries with sources. Link related pages and tables by name.", input_schema: { type: "object", properties: { doc_id: { type: "integer" }, title: { type: "string" }, body: { type: "string" } }, required: ["title", "body"], additionalProperties: false } },
    { name: "propose_for_alliance", description: "Suggest one of the player's own tables, pages or skills to the alliance admins for all members. Use when the alliance has no knowledge on the topic yet; the note explains it, e.g. 'No alliance data on hero revival costs yet'.", input_schema: { type: "object", properties: { kind: { type: "string", enum: ["table", "doc", "skill"] }, id: { type: "integer" }, note: { type: "string" } }, required: ["kind", "id", "note"], additionalProperties: false } },
  ];
}

/** Server-Werkzeuge von Anthropic (Websuche/-abruf), abschaltbar über AI_WEB_TOOLS=false. */
export function webTools(): Anthropic.ToolUnion[] {
  if (!env().AI_WEB_TOOLS) return [];
  return [
    // Varianten mit dynamischer Filterung (Claude 4.6+, also auch Haiku 5.5): weniger Eingabe-Token je Suche.
    // Lehnt die API sie ab, setzt ClaudeChatLlm den Chat ohne Websuche fort (Log: "[ai] Server-Werkzeuge abgelehnt").
    { type: "web_search_20260318", name: "web_search", max_uses: 5 },
    { type: "web_fetch_20260318", name: "web_fetch", max_uses: 3 },
  ] as Anthropic.ToolUnion[];
}

const TRIBES: Record<string, number> = { romans: 1, römer: 1, roman: 1, teutons: 2, germanen: 2, teuton: 2, gauls: 3, gallier: 3, gaul: 3, egyptians: 6, ägypter: 6, huns: 7, hunnen: 7, spartans: 8, spartaner: 8, vikings: 9, wikinger: 9 };

const schemas = {
  list_buildings: z.object({}).passthrough(),
  get_building: z.object({ name: z.string().min(1).max(60), from_level: z.number().int().optional(), to_level: z.number().int().optional() }),
  get_units: z.object({ tribe: z.string().max(30).optional() }),
  compare_battle_losses: z.object({ incident_id: z.number().int().optional() }),
  search_memory: z.object({ query: z.string().min(1).max(300) }),
  list_knowledge: z.object({}).passthrough(),
  get_knowledge_table: z.object({ table_id: z.number().int(), offset: z.number().int().min(0).optional() }),
  read_knowledge_doc: z.object({ doc_id: z.number().int() }),
  create_knowledge_table: z.object({ title: z.string().min(2).max(120), description: z.string().max(2000).optional(), columns: z.array(z.object({ name: z.string().min(1).max(60), type: z.string().optional(), options: z.array(z.string()).optional() })).min(1).max(40) }),
  add_knowledge_columns: z.object({ table_id: z.number().int(), columns: z.array(z.object({ name: z.string().min(1).max(60), type: z.string().optional(), options: z.array(z.string()).optional() })).min(1).max(40) }),
  add_knowledge_rows: z.object({ table_id: z.number().int(), rows: z.array(z.record(z.unknown())).min(1).max(500) }),
  update_knowledge_row: z.object({ row_id: z.number().int(), cells: z.record(z.unknown()) }),
  write_knowledge_doc: z.object({ doc_id: z.number().int().optional(), title: z.string().min(2).max(200), body: z.string().max(20_000) }),
  propose_for_alliance: z.object({ kind: z.enum(["table", "doc", "skill"]), id: z.number().int(), note: z.string().max(500) }),
};

/** Ergebnis von add_knowledge_rows fürs Modell: Anzahl, Bereich der row_ids und was nicht übernommen wurde. */
export function describeAddRows(ids: number[], r: AddRowsReport): string {
  const parts = [`added ${ids.length} rows (row_ids ${ids[0] ?? "-"}…${ids.at(-1) ?? "-"})`];
  if (r.skipped) parts.push(`${r.skipped} rows skipped (no value matched a column)`);
  if (r.unknownColumns.length) parts.push(`ignored unknown columns: ${r.unknownColumns.slice(0, 20).join(", ")}`);
  if (r.rejected.length) parts.push(`rejected values (wrong type, cell left empty): ${r.rejected.slice(0, 10).map((x) => `row ${x.row + 1} ${x.column}=${JSON.stringify(x.value).slice(0, 40)}`).join("; ")}${r.rejected.length > 10 ? ` … ${r.rejected.length - 10} more` : ""}`);
  return parts.join("; ");
}

/** Führt ein Werkzeug aus; Ergebnis ist Text (Markdown/JSON) für das Modell. Fehler → kurzer Text, kein Abbruch. */
export async function runChatTool(db: PrismaClient, actor: Actor, locale: Locale, name: string, input: unknown): Promise<{ text: string; error?: boolean }> {
  try {
    return await runTool(db, actor, locale, name, input);
  } catch (e) {
    // Fachfehler (keine Rechte, Limit, nicht gefunden) als Werkzeug-Fehler an das Modell, nicht als Abbruch
    const msg = e instanceof Error && "key" in e ? String((e as { key: string }).key) : e instanceof Error ? e.message : String(e);
    return { text: `failed: ${msg}`, error: true };
  }
}

async function runTool(db: PrismaClient, actor: Actor, locale: Locale, name: string, input: unknown): Promise<{ text: string; error?: boolean }> {
  const userId = actor.id;
  const schema = schemas[name as keyof typeof schemas];
  if (!schema) return { text: `unknown tool ${name}`, error: true };
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) return { text: `invalid input: ${parsed.error.issues.map((i) => i.message).join("; ")}`, error: true };
  const a = parsed.data as Record<string, unknown>;
  switch (name) {
    case "list_buildings": {
      const rows = await db.building.findMany({ select: { name: true, nameEn: true, maxLevel: true, category: true }, orderBy: { gid: "asc" } });
      return { text: rows.length ? rows.map((r) => `${r.nameEn ?? r.name} / ${r.name} (max ${r.maxLevel}, ${r.category})`).join("\n") : "no game data imported" };
    }
    case "get_building": {
      const q = String(a.name).trim().toLowerCase();
      const all = await db.building.findMany({ select: { id: true, name: true, nameEn: true, maxLevel: true, version: { select: { serverSpeed: true } } } });
      const b = all.find((x) => [x.name, x.nameEn].some((n) => n?.toLowerCase() === q)) ?? all.find((x) => [x.name, x.nameEn].some((n) => n?.toLowerCase().includes(q)));
      if (!b) return { text: `building "${a.name}" not found – use list_buildings`, error: true };
      const from = typeof a.from_level === "number" ? a.from_level : 0, to = typeof a.to_level === "number" ? a.to_level : b.maxLevel;
      const rows = await db.buildingLevel.findMany({ where: { buildingId: b.id, level: { gte: Math.max(0, from - 1), lte: to } }, orderBy: { level: "asc" }, include: { effectRows: true } });
      const levels = rows.map((l) => ({ ...l, effects: rowsToEffects(l.effectRows) }));
      const md = benefitsMarkdown(`${b.nameEn ?? b.name} / ${b.name} (max level ${b.maxLevel}, server speed x${b.version.serverSpeed})`, levels, b.version.serverSpeed, (id) => translate(locale, effectLabelKey(id) as MessageKey), locale);
      return { text: md };
    }
    case "get_units": {
      const t = a.tribe ? TRIBES[String(a.tribe).toLowerCase()] : undefined;
      if (a.tribe && !t) return { text: `unknown tribe "${a.tribe}"`, error: true };
      const rows = await db.unitName.findMany({ where: t ? { tribeVid: t } : {}, orderBy: [{ tribeVid: "asc" }, { slot: "asc" }] });
      if (!rows.length) return { text: "no unit data imported" };
      const head = "| tribe | slot | unit | attack | def_inf | def_cav | speed | upkeep | cost_total | train_time_s |\n|---|---|---|---|---|---|---|---|---|---|";
      return { text: `${head}\n${rows.map((r) => `| ${r.tribeVid} | ${r.slot} | ${r.nameEn}${r.nameDe ? ` / ${r.nameDe}` : ""} | ${r.attack ?? "?"} | ${r.defInf ?? "?"} | ${r.defCav ?? "?"} | ${r.speed ?? "?"} | ${r.upkeep ?? "?"} | ${r.costTotal ?? "?"} | ${r.trainTimeSec ?? "?"} |`).join("\n")}\n(tribe ids: 1 Romans, 2 Teutons, 3 Gauls, 6 Egyptians, 7 Huns, 8 Spartans, 9 Vikings; values at server speed 1, smithy 0)` };
    }
    case "compare_battle_losses": {
      const has = (v: unknown) => Array.isArray(v) && v.length > 0;
      const i = typeof a.incident_id === "number"
        ? await db.incident.findFirst({ where: { id: a.incident_id, userId } })
        : (await db.incident.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30 })).find((x) => has(x.attackerLosses) || has(x.defenderLosses)) ?? null;
      if (!i) return { text: "no own incident with battle report losses found", error: true };
      const c = await compareLosses(db, i);
      return { text: JSON.stringify({ incident: { id: i.id, type: i.type, attacker: i.attackerName, date: (i.occurredAt ?? i.createdAt).toISOString().slice(0, 10) }, attackerLosses: c.attacker, ownLosses: c.defender, moreLost: c.moreLost, note: "value = total training cost (wood+clay+iron+crop) of the lost units; heroes and units without cost data are listed under unknown" }) };
    }
    case "search_memory": {
      const hits = await searchMemoryHybrid(db, userId, String(a.query), 6);
      return { text: hits.length ? hits.map((h) => `- [${h.sourceType} ${h.updatedAt.toISOString().slice(0, 10)}] ${h.title}: ${h.body.slice(0, 500)}`).join("\n") : "nothing found" };
    }
    case "list_knowledge": {
      const k = await listKnowledge(db, actor);
      const t = k.tables.map((x) => `- table ${x.id} "${x.title}" (${x.status}${x.ownerId === userId ? ", own" : ""}, ${x.rows} rows, ${x.columns} columns)${x.description ? `: ${x.description.slice(0, 150)}` : ""}`);
      const d = k.docs.map((x) => `- doc ${x.id} "${x.title}" (${x.status}${x.ownerId === userId ? ", own" : ""})`);
      return { text: [...t, ...d].join("\n") || "no knowledge yet" };
    }
    case "get_knowledge_table":
      return { text: await tableMarkdown(db, actor, Number(a.table_id), 200) };
    case "read_knowledge_doc": {
      const d = await getDoc(db, actor, Number(a.doc_id));
      return d ? { text: `# ${d.title} (doc ${d.id}, ${d.table?.status ?? d.status})\n\n${d.body}` } : { text: "not found", error: true };
    }
    case "create_knowledge_table": {
      const t = await createTable(db, actor, { title: String(a.title), description: a.description as string | undefined, columns: a.columns as never, byAi: true });
      return { text: `created table ${t.id} "${t.title}" (private) with columns ${t.columns.map((c) => `${c.name} (${c.type})`).join(", ")}` };
    }
    case "add_knowledge_columns":
      return { text: `added ${await addColumns(db, actor, Number(a.table_id), a.columns as never)} columns` };
    case "add_knowledge_rows": {
      const report: AddRowsReport = { skipped: 0, unknownColumns: [], rejected: [] };
      const ids = await addRows(db, actor, Number(a.table_id), a.rows as Record<string, unknown>[], report);
      return { text: describeAddRows(ids, report) };
    }
    case "update_knowledge_row":
      await updateRow(db, actor, Number(a.row_id), a.cells as Record<string, unknown>);
      return { text: "updated" };
    case "write_knowledge_doc": {
      const id = await writeDoc(db, actor, { id: a.doc_id as number | undefined, title: String(a.title), body: String(a.body), byAi: true });
      return { text: `saved doc ${id}` };
    }
    case "propose_for_alliance":
      await propose(db, actor, a.kind as "table" | "doc" | "skill", Number(a.id), String(a.note));
      return { text: "proposed – the alliance admins will see it under Knowledge → Proposals" };
  }
  return { text: "unsupported", error: true };
}
