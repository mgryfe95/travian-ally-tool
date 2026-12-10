import { PrismaClient } from "@prisma/client";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { setChatLlm, type ChatLlm, type LlmRequest } from "@/lib/ai/chat";
import { setEmbedder, type Embedder } from "@/lib/ai/embed";
import { describeAddRows, runChatTool } from "@/lib/ai/tools";
import { seedPermissions } from "@/lib/services/admin";
import { createChat, listChats, sendChatMessage } from "@/lib/services/aichat";
import { addColumns, addRows, createTable, type AddRowsReport, decide, deleteRow, deleteTable, getTable, listKnowledge, normalizeCell, proposalCount, propose, tableMarkdown, updateRow, writeDoc } from "@/lib/services/knowledge";
import { listMemory, searchMemoryHybrid } from "@/lib/services/memory";
import { saveSkill, skillContext } from "@/lib/services/skills";

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const me = { id: "u1", role: "MEMBER" as const };
const other = { id: "u2", role: "MEMBER" as const };
const mod = { id: "m1", role: "MODERATOR" as const };
const VOCAB = ["hero", "revive", "cost", "level", "wall"];
const fakeEmbedder: Embedder = { async embed(texts) { return { model: "fake-1", tokens: 1, vectors: texts.map((s) => VOCAB.map((v) => (s.toLowerCase().includes(v) ? 1 : 0) + 0.01)) }; } };
let requests: LlmRequest[] = [];
const fakeLlm: ChatLlm = { async complete(req) { requests.push(req); return { text: "ok", model: "claude-haiku-5-5", usage: { input_tokens: 1, output_tokens: 1 } }; } };

beforeEach(async () => {
  await db.$executeRaw`TRUNCATE "User","RolePermission","KnowledgeTable","KnowledgeDoc","AiSkill","MemoryDoc","AiChat","AiUsage" RESTART IDENTITY CASCADE`;
  await seedPermissions(db);
  await db.user.createMany({ data: [{ id: "u1", name: "u1", email: "u1@x.de", role: "MEMBER" }, { id: "u2", name: "u2", email: "u2@x.de", role: "MEMBER" }, { id: "m1", name: "m1", email: "m1@x.de", role: "MODERATOR" }] });
  setEmbedder(fakeEmbedder);
  requests = [];
});
afterEach(() => { setEmbedder(undefined); setChatLlm(undefined); });
afterAll(() => db.$disconnect());

describe("Wissens-Tabellen", () => {
  it("Basis mit zwei Spalten, typisierte Spalten, 500 Zeilen in einem Aufruf, MD-Seiten je Zeile, eingebettet", async () => {
    const t = await createTable(db, me, { title: "Held wiederbeleben" });
    expect(t.columns.map((c) => [c.name, c.type])).toEqual([["Name", "text"], ["Wert", "text"]]);
    expect(await addColumns(db, me, t.id, [{ name: "Level", type: "number" }, { name: "Erklärung", type: "md" }, { name: "Quelle", type: "url" }, { name: "name", type: "text" }])).toBe(3);
    const rows = Array.from({ length: 500 }, (_, i) => ({ Name: `Hero level ${i}`, Level: `${i}`, Wert: "x", Erklärung: i < 2 ? `Revive cost at level ${i}` : "", Quelle: "javascript:alert(1)" }));
    const ids = await addRows(db, me, t.id, rows);
    expect(ids).toHaveLength(500);
    const view = await getTable(db, me, t.id, { limit: 3 });
    expect(view.total).toBe(500);
    const lvl = view.columns.find((c) => c.name === "Level")!;
    const md = view.columns.find((c) => c.name === "Erklärung")!;
    const src = view.columns.find((c) => c.name === "Quelle")!;
    expect(view.rows[1]!.cells[String(lvl.id)]).toBe(1);
    expect(view.rows[1]!.cells[String(src.id)]).toBeUndefined(); // unsichere URL verworfen
    expect(view.rows[1]!.docs[String(md.id)]!.body).toBe("Revive cost at level 1");
    expect(await db.knowledgeDoc.count({ where: { tableId: t.id } })).toBe(2);
    const mem = await listMemory(db, "u1", { sourceType: "kb_row", take: 500 });
    expect(mem).toHaveLength(500);
    expect(mem.every((m) => m.embedModel === "fake-1")).toBe(true);
    await expect(addRows(db, me, t.id, Array.from({ length: 501 }, () => ({ Name: "x" })))).rejects.toThrow();
  });

  it("Zellen normalisieren", () => {
    expect(normalizeCell({ type: "number", options: [] }, "1.200")).toBe(1200);
    expect(normalizeCell({ type: "number", options: [] }, "2,5")).toBe(2.5);
    expect(normalizeCell({ type: "checkbox", options: [] }, "ja")).toBe(true);
    expect(normalizeCell({ type: "date", options: [] }, "2026-11-18T10:00")).toBe("2026-11-18");
    expect(normalizeCell({ type: "url", options: [] }, "https://support.travian.com/x")).toBe("https://support.travian.com/x");
    expect(normalizeCell({ type: "text", options: [] }, "")).toBeNull();
  });

  it("englische Tausender aus Web-Quellen, deutsche Dezimalzahlen bleiben", () => {
    const num = (v: unknown) => normalizeCell({ type: "number", options: [] }, v);
    expect(num("1,234,567")).toBe(1234567);
    expect(num("12,345.5")).toBe(12345.5);
    expect(num("1.234,5")).toBe(1234.5);
    expect(num("2,5")).toBe(2.5);
    expect(num("1 200")).toBe(1200);
    expect(num(Number.NaN)).toBeNull();
    expect(num("viel")).toBeNull();
  });

  it("Massenanlage meldet übersprungene Zeilen, unbekannte Spalten und verworfene Werte; Tabellenlimit → nichts angelegt", async () => {
    const t = await createTable(db, me, { title: "Koordinaten", columns: [{ name: "x", type: "number" }, { name: "y", type: "number" }, { name: "Label", type: "text" }] });
    const report: AddRowsReport = { skipped: 0, unknownColumns: [], rejected: [] };
    const rows = [...Array.from({ length: 498 }, (_, i) => ({ x: i + 1, y: (i + 1) * 2, Label: `P${i + 1}` })), { x: "abc", Label: "bad", Quelle: "https://x" }, { Foo: 1 }];
    const ids = await addRows(db, me, t.id, rows, report);
    expect(ids).toHaveLength(499);
    expect(report).toEqual({ skipped: 1, unknownColumns: ["Quelle", "Foo"], rejected: [{ row: 498, column: "x", value: "abc" }] });
    const text = describeAddRows(ids, report);
    expect(text).toMatch(/^added 499 rows/);
    expect(text).toContain("1 rows skipped");
    expect(text).toContain("ignored unknown columns: Quelle, Foo");
    expect(text).toContain('row 499 x="abc"');
    const view = await getTable(db, me, t.id, { limit: 1000 });
    const x = view.columns.find((c) => c.name === "x")!;
    expect(view.rows.map((r) => r.cells[String(x.id)]).slice(0, 3)).toEqual([1, 2, 3]);
    expect(view.rows.map((r) => r.id)).toEqual(ids);
    // Tabellenlimit überschritten → nichts angelegt
    const before = await db.knowledgeRow.count({ where: { tableId: t.id } });
    await db.knowledgeRow.createMany({ data: Array.from({ length: 4500 }, (_, j) => ({ tableId: t.id, cells: {}, sortOrder: 1000 + j, createdBy: "u1" })) });
    await expect(addRows(db, me, t.id, Array.from({ length: 2 }, () => ({ x: 1 })))).rejects.toThrow();
    expect(await db.knowledgeRow.count({ where: { tableId: t.id } })).toBe(before + 4500);
  });

  it("KI-Werkzeug add_knowledge_rows: Rückmeldung als Text", async () => {
    const t = await createTable(db, me, { title: "Truppen", columns: [{ name: "Name", type: "text" }, { name: "Kosten", type: "number" }] });
    const r = await runChatTool(db, me, "de", "add_knowledge_rows", { table_id: t.id, rows: [{ Name: "Phalanx", Kosten: 290 }, { Name: "Schwertkämpfer", Cost: 455 }] });
    expect(r.error).toBeUndefined();
    expect(r.text).toMatch(/^added 2 rows \(row_ids \d+…\d+\); ignored unknown columns: Cost$/);
  });

  it("privat → Vorschlag → Allianz: Sichtbarkeit, Rechte, globales Gedächtnis", async () => {
    const t = await createTable(db, me, { title: "Hero revive cost" });
    const [rowId] = await addRows(db, me, t.id, [{ Name: "Level 10", Wert: "1500" }]);
    await expect(getTable(db, other, t.id)).rejects.toThrow();
    await expect(addRows(db, other, t.id, [{ Name: "x" }])).rejects.toThrow();
    expect((await searchMemoryHybrid(db, "u2", "hero revive cost", 5)).length).toBe(0);
    await expect(propose(db, other, "table", t.id, "x")).rejects.toThrow();
    await propose(db, me, "table", t.id, "Noch keine Allianz-Daten zu Helden-Wiederbelebung");
    expect(await proposalCount(db, me)).toBe(0);
    expect(await proposalCount(db, mod)).toBe(1);
    expect((await listKnowledge(db, mod)).proposals.tables[0]).toMatchObject({ id: t.id, proposalNote: "Noch keine Allianz-Daten zu Helden-Wiederbelebung" });
    await expect(decide(db, me, "table", t.id, true)).rejects.toThrow();
    await decide(db, mod, "table", t.id, true);
    expect((await getTable(db, other, t.id)).editable).toBe(false); // Allianz: lesen ja, bearbeiten nur knowledge.manage
    expect((await getTable(db, me, t.id)).editable).toBe(false);
    expect((await getTable(db, mod, t.id)).editable).toBe(true);
    const hits = await searchMemoryHybrid(db, "u2", "hero revive cost", 5);
    expect(hits.map((h) => h.sourceType)).toContain("kb_row");
    expect((await listMemory(db, "u2")).find((m) => m.sourceType === "kb_row")).toMatchObject({ scope: "global" });
    await updateRow(db, mod, rowId!, { Wert: "" });
    expect(Object.keys((await getTable(db, mod, t.id)).rows[0]!.cells)).toHaveLength(1);
    await deleteRow(db, mod, rowId!);
    expect(await listMemory(db, "u2", { sourceType: "kb_row" })).toEqual([]);
    await deleteTable(db, mod, t.id);
    expect(await listMemory(db, "u2")).toEqual([]);
  });

  it("Wiki-Seiten: anlegen, ändern, vorschlagen, ablehnen", async () => {
    const id = await writeDoc(db, me, { title: "Deff-Leitfaden", body: "**Wall** zuerst" });
    await writeDoc(db, me, { id, title: "Deff-Leitfaden", body: "**Wall** zuerst, dann Truppen" });
    expect((await listMemory(db, "u1", { sourceType: "kb_doc" }))[0]!.body).toMatch(/dann Truppen/);
    await expect(writeDoc(db, other, { id, title: "x", body: "hack" })).rejects.toThrow();
    await propose(db, me, "doc", id, "");
    await decide(db, mod, "doc", id, false);
    expect((await db.knowledgeDoc.findUnique({ where: { id } }))?.status).toBe("private");
  });
});

describe("Skills und KI-Werkzeuge", () => {
  it("Skill mit Tabelle: Chats je Skill, Anweisungen und Tabelle im Prompt", async () => {
    const t = await createTable(db, me, { title: "Deff-Liste" });
    await addRows(db, me, t.id, [{ Name: "Wall", Wert: "Level 20" }]);
    const foreign = await createTable(db, other, { title: "Geheim" });
    const s = await saveSkill(db, me, { name: "Deff-Koordinator", instructions: "Frag immer nach der Ankunftszeit.", tableIds: [t.id, foreign.id] });
    expect(s.tableIds).toEqual([t.id]); // fremde Tabelle nicht verknüpfbar
    expect(await skillContext(db, me, s.id)).toMatch(/Frag immer nach der Ankunftszeit[\s\S]*Deff-Liste[\s\S]*\| Wall \| Level 20 \|/);
    await expect(createChat(db, other, s.id)).rejects.toThrow(); // privater Skill
    const c = await createChat(db, me, s.id);
    expect((await listChats(db, "u1"))[0]).toMatchObject({ id: c.id, skillName: "Deff-Koordinator" });
    setChatLlm(fakeLlm);
    await sendChatMessage(db, me, c.id, "Hilfe bei Deff", "de");
    expect(requests[0]!.system[1]).toMatch(/Active skill "Deff-Koordinator"[\s\S]*Ankunftszeit/);
  });

  it("Werkzeuge: Tabelle anlegen, Zeilen in Masse, Liste, Vorschlag; Fehler kommen als Werkzeug-Fehler zurück", async () => {
    const created = await runChatTool(db, me, "de", "create_knowledge_table", { title: "Helden-Wiederbelebung", columns: [{ name: "Heldenlevel", type: "number" }, { name: "Kosten Holz", type: "number" }, { name: "Quelle", type: "url" }] });
    const id = Number(/table (\d+)/.exec(created.text)![1]);
    expect(created.text).toMatch(/private/);
    const rows = Array.from({ length: 100 }, (_, i) => ({ Heldenlevel: i, "Kosten Holz": 100 + i * 10, Quelle: "https://support.travian.com/de/hero" }));
    expect((await runChatTool(db, me, "de", "add_knowledge_rows", { table_id: id, rows })).text).toMatch(/added 100 rows/);
    expect((await runChatTool(db, me, "de", "list_knowledge", {})).text).toMatch(/table \d+ "Helden-Wiederbelebung" \(private, own, 100 rows, 3 columns\)/);
    expect((await runChatTool(db, me, "de", "get_knowledge_table", { table_id: id })).text).toMatch(/\| 1 \| 0 \| 100 \| https:\/\/support\.travian\.com\/de\/hero \|/);
    const err = await runChatTool(db, other, "de", "add_knowledge_rows", { table_id: id, rows: [{ Heldenlevel: 1 }] });
    expect(err.error).toBe(true);
    expect((await runChatTool(db, me, "de", "add_knowledge_rows", { table_id: id, rows: [] })).error).toBe(true);
    expect((await runChatTool(db, me, "de", "propose_for_alliance", { kind: "table", id, note: "Noch keine Allianz-Daten zu Helden-Wiederbelebungs-Kosten" })).text).toMatch(/proposed/);
    expect(await proposalCount(db, mod)).toBe(1);
    const doc = await runChatTool(db, me, "de", "write_knowledge_doc", { title: "Helden-Wiederbelebung erklärt", body: "Kosten steigen mit dem Level." });
    expect((await runChatTool(db, me, "de", "read_knowledge_doc", { doc_id: Number(/doc (\d+)/.exec(doc.text)![1]) })).text).toMatch(/Kosten steigen/);
    expect(await tableMarkdown(db, me, id, 1)).toMatch(/… 99 more rows/);
  });
});
