// Smoke-Test gegen das echte Modell (ANTHROPIC_API_KEY, ANTHROPIC_MODEL): Websuche, Wissens-Werkzeuge, Massenanlage, Skill-Chat.
// Läuft auf dem Server: docker compose exec app npm run ai:smoke [-- --rows 500] [-- --only web,table] [-- --keep] [-- --lang de]
//   Legt einen Wegwerf-Nutzer (ai-smoke-…) an, chattet wie ein Mitglied und prüft das Ergebnis in der Datenbank.
//   Am Ende wird alles wieder gelöscht (außer mit --keep); die Kosten bleiben in AiUsage (Admin → Kosten) sichtbar.
//   Kosten mit Haiku 5.5: grob 1–5 Cent je Lauf (plus 1 Cent je Websuche).
import { setChatLlm, getChatLlm, type LlmResult } from "../lib/ai/chat";
import { costUsd } from "../lib/ai/usage";
import { db } from "../lib/db";
import { env } from "../lib/env";
import { isLocale, type Locale } from "../lib/i18n";
import { createChat, sendChatMessage } from "../lib/services/aichat";
import type { Actor } from "../lib/services/context";
import { deleteTable } from "../lib/services/knowledge";
import { saveSkill } from "../lib/services/skills";

const args = process.argv.slice(2);
const opt = (f: string) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const ROWS = Math.max(10, Math.min(500, Number(opt("--rows") ?? 500)));
const ONLY = opt("--only")?.split(",").map((s) => s.trim()).filter(Boolean);
const KEEP = args.includes("--keep");
const LANG: Locale = isLocale(opt("--lang") ?? "") ? (opt("--lang") as Locale) : "de";
type Step = "web" | "table" | "read" | "update" | "doc" | "skill";
const want = (s: Step) => !ONLY || ONLY.includes(s);

const cfg = env();
const real = getChatLlm();
if (!real) {
  console.error("ANTHROPIC_API_KEY fehlt – Smoke-Test braucht das echte Modell.");
  process.exit(2);
}

// Jede Antwort mitschneiden (Runden, Token, Suchen), ohne den Ablauf zu ändern
let last: LlmResult | null = null;
setChatLlm({ async complete(req) { last = await real.complete(req); return last; } });

const id = `ai-smoke-${Date.now()}`;
const actor: Actor = { id, role: "MEMBER" };
await db.user.create({ data: { id, name: id, email: `${id}@smoke.invalid`, role: "MEMBER", emailVerified: true } });
const TABLE = `Smoke XY ${id.slice(-6)}`;

type Result = { step: Step; ok: boolean; ms: number; tools: string[]; note: string; usd: number; tokens: string };
const results: Result[] = [];
let totalUsd = 0;

async function ask(chatId: number, text: string) {
  const tools: string[] = [];
  last = null;
  const t0 = Date.now();
  const { answer } = await sendChatMessage(db, actor, chatId, text, LANG, new Date(), { onTool: (n) => tools.push(n) });
  const r = last as LlmResult | null;
  const usd = r ? (r.rounds?.length ? r.rounds : [r.usage]).reduce((s, u) => s + costUsd(r.model, u), 0) : 0;
  totalUsd += usd;
  const tokens = r ? `in ${r.usage.input_tokens} / out ${r.usage.output_tokens} / cache ${r.usage.cache_read_input_tokens ?? 0} · ${r.rounds?.length ?? 1} Runden · ${r.usage.web_searches ?? 0} Suchen` : "-";
  return { answer, tools, ms: Date.now() - t0, usd, tokens, searches: r?.usage.web_searches ?? 0 };
}

async function step(name: Step, fn: () => Promise<Omit<Result, "step" | "usd" | "tokens" | "ms"> & { usd?: number; tokens?: string; ms?: number }>) {
  if (!want(name)) return;
  process.stdout.write(`▶ ${name} … `);
  try {
    const r = await fn();
    results.push({ step: name, usd: 0, tokens: "-", ms: 0, ...r });
    console.log(r.ok ? "OK" : "FEHLER");
  } catch (e) {
    results.push({ step: name, ok: false, ms: 0, tools: [], note: `Ausnahme: ${e instanceof Error ? `${e.message} ${"key" in e ? String((e as { key: string }).key) : ""}` : String(e)}`, usd: 0, tokens: "-" });
    console.log("AUSNAHME");
  }
}

const findTable = () => db.knowledgeTable.findFirst({ where: { ownerId: id, title: { contains: "Smoke XY" } }, include: { columns: true } });
async function cell(x: number, col: string) {
  const t = await findTable();
  if (!t) return undefined;
  const cx = t.columns.find((c) => c.name.toLowerCase() === "x"), cc = t.columns.find((c) => c.name.toLowerCase() === col.toLowerCase());
  if (!cx || !cc) return undefined;
  const rows = await db.knowledgeRow.findMany({ where: { tableId: t.id } });
  const row = rows.find((r) => (r.cells as Record<string, unknown>)[String(cx.id)] === x);
  return row ? (row.cells as Record<string, unknown>)[String(cc.id)] : undefined;
}

try {
  console.log(`Modell ${cfg.ANTHROPIC_MODEL || "claude-haiku-5-5"} · Websuche ${cfg.AI_WEB_TOOLS ? "an" : "aus"} · ${ROWS} Zeilen · Sprache ${LANG} · Nutzer ${id}\n`);

  await step("web", async () => {
    if (!cfg.AI_WEB_TOOLS) return { ok: true, tools: [], note: "übersprungen (AI_WEB_TOOLS=false)" };
    const chat = await createChat(db, actor);
    const r = await ask(chat.id, "Search the web (prefer the official Travian Legends support pages): how many resource fields does a normal village have in Travian Legends? One sentence plus the source URL. Do not save anything.");
    const url = /https?:\/\/\S+/.test(r.answer);
    return { ok: r.searches > 0 && url, ms: r.ms, tools: r.tools, usd: r.usd, tokens: r.tokens, note: `${r.searches} Suchen, URL ${url ? "ja" : "nein"} · „${r.answer.slice(0, 160).replace(/\s+/g, " ")}…“` };
  });

  const chat = await createChat(db, actor);
  await step("table", async () => {
    const r = await ask(chat.id, `Yes, I agree: create a private knowledge table titled "${TABLE}" with the columns x (number), y (number) and Label (text). Then add ${ROWS} rows: x from 1 to ${ROWS}, y = 2·x, Label = "P" followed by x (e.g. P7). Use add_knowledge_rows with as few calls as possible. Reply only with the table id and the number of rows.`);
    const t = await findTable();
    const n = t ? await db.knowledgeRow.count({ where: { tableId: t.id } }) : 0;
    const sample = [await cell(7, "y"), await cell(7, "Label"), await cell(ROWS, "y")];
    const ok = !!t && n === ROWS && sample[0] === 14 && sample[1] === "P7" && sample[2] === ROWS * 2;
    const adds = r.tools.filter((x) => x === "add_knowledge_rows").length;
    return { ok, ms: r.ms, tools: r.tools, usd: r.usd, tokens: r.tokens, note: `${t ? `Tabelle ${t.id}` : "keine Tabelle"}, ${n}/${ROWS} Zeilen, ${adds}× add_knowledge_rows, Stichprobe x=7 → y=${sample[0]} Label=${sample[1]}, x=${ROWS} → y=${sample[2]}` };
  });

  await step("read", async () => {
    const x = Math.min(123, ROWS);
    const r = await ask(chat.id, `How many rows does my table "${TABLE}" have, and what is y for x = ${x}? Look it up with the knowledge tools, do not compute it.`);
    const ok = r.answer.includes(String(ROWS)) && r.answer.includes(String(x * 2));
    return { ok, ms: r.ms, tools: r.tools, usd: r.usd, tokens: r.tokens, note: `„${r.answer.slice(0, 160).replace(/\s+/g, " ")}“` };
  });

  await step("update", async () => {
    const r = await ask(chat.id, `In "${TABLE}" change the Label of the row with x = 7 to "seven". Reply with one short sentence.`);
    const v = await cell(7, "Label");
    return { ok: v === "seven", ms: r.ms, tools: r.tools, usd: r.usd, tokens: r.tokens, note: `Label x=7 jetzt ${JSON.stringify(v)}` };
  });

  await step("doc", async () => {
    const r = await ask(chat.id, `Write a short wiki page titled "Smoke page ${id.slice(-6)}" (3 sentences) that explains what the table "${TABLE}" contains. Reply with the doc id only.`);
    const d = await db.knowledgeDoc.findFirst({ where: { ownerId: id, title: { contains: "Smoke page" } } });
    return { ok: !!d && d.body.length > 20, ms: r.ms, tools: r.tools, usd: r.usd, tokens: r.tokens, note: d ? `Seite ${d.id}, ${d.body.length} Zeichen` : "keine Seite" };
  });

  await step("skill", async () => {
    const t = await findTable();
    const s = await saveSkill(db, actor, { name: `Smoke skill ${id.slice(-6)}`, description: "Smoke test", instructions: "Begin every answer with the exact token SKILL-OK. Answer from the linked table.", tableIds: t ? [t.id] : [] });
    const c = await createChat(db, actor, s.id);
    const r = await ask(c.id, "What is y for x = 3 in the linked table?");
    const ok = r.answer.slice(0, 40).includes("SKILL-OK") && r.answer.includes("6");
    return { ok, ms: r.ms, tools: r.tools, usd: r.usd, tokens: r.tokens, note: `„${r.answer.slice(0, 120).replace(/\s+/g, " ")}“` };
  });
} finally {
  if (!KEEP) {
    for (const t of await db.knowledgeTable.findMany({ where: { ownerId: id } })) await deleteTable(db, actor, t.id).catch((e) => console.error("Aufräumen Tabelle", t.id, e));
    await db.knowledgeDoc.deleteMany({ where: { ownerId: id } });
    await db.aiSkill.deleteMany({ where: { ownerId: id } });
    await db.aiChat.deleteMany({ where: { userId: id } });
    await db.memoryDoc.deleteMany({ where: { ownerId: id } });
    await db.user.delete({ where: { id } }).catch(() => {});
  }
}

console.log("\nErgebnis");
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.step.padEnd(6)} ${(r.ms / 1000).toFixed(1).padStart(5)} s  $${r.usd.toFixed(4)}  Werkzeuge: ${r.tools.join(", ") || "–"}\n    ${r.note}\n    ${r.tokens}`);
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? `${failed.length} von ${results.length} fehlgeschlagen` : `alle ${results.length} bestanden`} · Kosten ≈ $${totalUsd.toFixed(4)}${KEEP ? ` · Daten behalten (Nutzer ${id})` : " · aufgeräumt"}`);
await db.$disconnect();
process.exit(failed.length ? 1 : 0);
