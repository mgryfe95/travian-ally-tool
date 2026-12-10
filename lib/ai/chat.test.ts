import { describe, expect, it } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { ChatAiError, ClaudeChatLlm, MAX_TOOL_ROUNDS, TRUNCATED_TOOL_CALL } from "./chat";

type Res = Partial<Anthropic.Message> & { content: Anthropic.ContentBlock[]; stop_reason: Anthropic.Message["stop_reason"] };
function fakeApi(responses: Res[]) {
  const calls: Anthropic.MessageStreamParams[] = [];
  const api = {
    messages: {
      stream(p: Anthropic.MessageStreamParams) {
        calls.push(JSON.parse(JSON.stringify(p)));
        const r = responses.shift()!;
        const handlers: ((d: string) => void)[] = [];
        return {
          on(_e: "text", h: (d: string) => void) { handlers.push(h); return this; },
          async finalMessage() {
            for (const b of r.content) if (b.type === "text") for (const h of handlers) h(b.text);
            return { usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 2 }, ...r };
          },
        };
      },
    },
  };
  return { api: api as unknown as Anthropic, calls };
}

describe("ClaudeChatLlm: Streaming und Werkzeug-Schleife", () => {
  it("führt Werkzeuge aus, gibt Ergebnisse in einer Nachricht zurück und streamt den Text", async () => {
    const { api, calls } = fakeApi([
      { stop_reason: "tool_use", content: [{ type: "text", text: "Moment.", citations: null } as Anthropic.TextBlock, { type: "tool_use", id: "t1", name: "get_units", input: { tribe: "gauls" } } as Anthropic.ToolUseBlock, { type: "tool_use", id: "t2", name: "nope", input: {} } as Anthropic.ToolUseBlock] },
      { stop_reason: "end_turn", content: [{ type: "text", text: "Phalanx kostet 290.", citations: null } as Anthropic.TextBlock] },
    ]);
    const llm = new ClaudeChatLlm("k", "claude-haiku-5-5", api);
    const streamed: string[] = [];
    const tools: string[] = [];
    const r = await llm.complete({
      system: ["S"], messages: [{ role: "user", content: "Was kostet die Phalanx?" }],
      tools: [{ name: "get_units", input_schema: { type: "object" } }],
      runTool: async (name) => (name === "get_units" ? { text: "| Phalanx | 290 |" } : { text: "unknown", error: true }),
      onText: (d) => streamed.push(d), onTool: (n) => tools.push(n),
    });
    expect(r.text).toBe("Moment.\n\nPhalanx kostet 290.");
    expect(streamed.join("")).toBe(r.text);
    expect(tools).toEqual(["get_units", "nope"]);
    expect(r.usage).toMatchObject({ input_tokens: 20, output_tokens: 10, cache_read_input_tokens: 4 });
    const second = calls[1]!;
    expect(second.messages.at(-2)).toMatchObject({ role: "assistant" });
    expect(second.messages.at(-1)).toEqual({ role: "user", content: [
      { type: "tool_result", tool_use_id: "t1", content: "| Phalanx | 290 |" },
      { type: "tool_result", tool_use_id: "t2", content: "unknown", is_error: true },
    ] });
    expect(calls[0]!.system).toEqual([{ type: "text", text: "S", cache_control: { type: "ephemeral" } }]);
  });
  it("Ablehnung → Fehler", async () => {
    const { api } = fakeApi([{ stop_reason: "refusal", content: [] }]);
    await expect(new ClaudeChatLlm("k", "m", api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }] })).rejects.toThrow();
  });
});

describe("ClaudeChatLlm: Websuche (pause_turn) und Kosten", () => {
  it("setzt nach pause_turn ohne neue Nutzer-Nachricht fort und zählt Suchen", async () => {
    const calls: Anthropic.MessageStreamParams[] = [];
    const responses = [
      { stop_reason: "pause_turn", container: { id: "cnt_1", expires_at: "x" }, content: [{ type: "server_tool_use", id: "s1", name: "web_search", input: { query: "hero revive cost" } }], usage: { input_tokens: 5, output_tokens: 1, server_tool_use: { web_search_requests: 2 } } },
      { stop_reason: "end_turn", content: [{ type: "text", text: "Laut Support …", citations: null }], usage: { input_tokens: 5, output_tokens: 3 } },
    ];
    const api = { messages: { stream(p: Anthropic.MessageStreamParams) { calls.push(JSON.parse(JSON.stringify(p))); const r = responses.shift()!; return { on() { return this; }, async finalMessage() { return r; } }; } } } as unknown as Anthropic;
    const r = await new ClaudeChatLlm("k", "claude-haiku-5-5", api).complete({ system: ["S"], messages: [{ role: "user", content: "Was kostet Wiederbeleben?" }], tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 5 } as Anthropic.ToolUnion], runTool: async () => ({ text: "" }) });
    expect(r.text).toBe("Laut Support …");
    expect(calls[0]!.container).toBeUndefined();
    expect(r.usage.web_searches).toBe(2);
    expect(calls[1]!.messages.at(-1)).toMatchObject({ role: "assistant" });
    expect(calls[1]!.messages).toHaveLength(2);
    expect(calls[1]!.container).toBe("cnt_1");
  });
});

/** Fake-API mit festen Antworten; `fail` wirft vor der n-ten Antwort einen Fehler. */
function scripted(responses: (Res | Error)[]) {
  const calls: Anthropic.MessageStreamParams[] = [];
  const api = { messages: { stream(p: Anthropic.MessageStreamParams) {
    calls.push(JSON.parse(JSON.stringify(p)));
    const r = responses.shift()!;
    return { on() { return this; }, async finalMessage() { if (r instanceof Error) throw r; return { usage: { input_tokens: 10, output_tokens: 5 }, ...r }; } };
  } } } as unknown as Anthropic;
  return { api, calls };
}
const toolUse = (id: string, name: string, input: unknown = {}) => ({ type: "tool_use", id, name, input }) as Anthropic.ToolUseBlock;
const txt = (text: string) => ({ type: "text", text, citations: null }) as Anthropic.TextBlock;
const TOOLS = [{ name: "add_knowledge_rows", input_schema: { type: "object" as const } }];

describe("ClaudeChatLlm: Grenzfälle mit echtem Modell", () => {
  it("letzte Runde: Werkzeuge bleiben definiert (Verlauf enthält tool_use), tool_choice none", async () => {
    const { api, calls } = scripted([
      ...Array.from({ length: MAX_TOOL_ROUNDS }, (_, i) => ({ stop_reason: "tool_use" as const, content: [toolUse(`t${i}`, "add_knowledge_rows")] })),
      { stop_reason: "end_turn", content: [txt("fertig")] },
    ]);
    const ran: string[] = [];
    const r = await new ClaudeChatLlm("k", "claude-haiku-5-5", api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }], tools: TOOLS, runTool: async (n) => { ran.push(n); return { text: "ok" }; } });
    expect(r.text).toBe("fertig");
    expect(ran).toHaveLength(MAX_TOOL_ROUNDS);
    expect(calls).toHaveLength(MAX_TOOL_ROUNDS + 1);
    expect(calls.at(-1)!.tools).toHaveLength(1);
    expect(calls.at(-1)!.tool_choice).toEqual({ type: "none" });
    expect(calls[0]!.tool_choice).toBeUndefined();
    expect(r.rounds).toHaveLength(MAX_TOOL_ROUNDS + 1);
  });

  it("am Ausgabelimit abgeschnittener Werkzeug-Aufruf wird nicht ausgeführt; Modell teilt auf", async () => {
    const { api, calls } = scripted([
      { stop_reason: "max_tokens", content: [toolUse("big", "add_knowledge_rows", { table_id: 1, rows: [{ a: 1 }] })] },
      { stop_reason: "tool_use", content: [toolUse("p1", "add_knowledge_rows", { table_id: 1, rows: [] })] },
      { stop_reason: "end_turn", content: [txt("500 Zeilen angelegt")] },
    ]);
    const ran: string[] = [];
    const r = await new ClaudeChatLlm("k", "claude-haiku-5-5", api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }], tools: TOOLS, runTool: async (_n, input) => { ran.push(JSON.stringify(input)); return { text: "added" }; } });
    expect(r.text).toBe("500 Zeilen angelegt");
    expect(ran).toEqual([JSON.stringify({ table_id: 1, rows: [] })]);
    expect(calls[1]!.messages.at(-1)).toEqual({ role: "user", content: [{ type: "tool_result", tool_use_id: "big", content: TRUNCATED_TOOL_CALL, is_error: true }] });
  });

  it("zweimal abgeschnitten → Fehler statt Endlosschleife; ohne Werkzeug-Aufruf sofort Fehler", async () => {
    const big = { stop_reason: "max_tokens" as const, content: [toolUse("b", "add_knowledge_rows")] };
    await expect(new ClaudeChatLlm("k", "m", scripted([big, { ...big }]).api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }], tools: TOOLS, runTool: async () => ({ text: "" }) })).rejects.toThrow(ChatAiError);
    await expect(new ClaudeChatLlm("k", "m", scripted([{ stop_reason: "max_tokens", content: [txt("abgeschn")] }]).api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }] })).rejects.toThrow(ChatAiError);
  });

  it("Websuche von der API abgelehnt (400) → einmal ohne Server-Werkzeuge weiter", async () => {
    const bad = new Anthropic.BadRequestError(400, { type: "error", error: { type: "invalid_request_error", message: "tools.1: unknown tool type" } }, "unknown tool type", new Headers());
    const { api, calls } = scripted([bad, { stop_reason: "end_turn", content: [txt("ohne Web")] }]);
    const tools = [...TOOLS, { type: "web_search_20260318", name: "web_search", max_uses: 5 } as Anthropic.ToolUnion];
    const r = await new ClaudeChatLlm("k", "m", api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }], tools, runTool: async () => ({ text: "" }) });
    expect(r.text).toBe("ohne Web");
    expect(calls[1]!.tools!.map((t) => ("name" in t ? t.name : "?"))).toEqual(["add_knowledge_rows"]);
    // ohne Server-Werkzeuge wird ein 400 nicht verschluckt
    await expect(new ClaudeChatLlm("k", "m", scripted([bad]).api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }], tools: TOOLS, runTool: async () => ({ text: "" }) })).rejects.toThrow(Anthropic.BadRequestError);
  });

  it("mehrere Aufrufe einer Antwort laufen nacheinander (Schreibwerkzeuge hängen voneinander ab)", async () => {
    const { api } = scripted([
      { stop_reason: "tool_use", content: [toolUse("a", "add_knowledge_rows"), toolUse("b", "add_knowledge_rows")] },
      { stop_reason: "end_turn", content: [txt("ok")] },
    ]);
    const log: string[] = [];
    await new ClaudeChatLlm("k", "m", api).complete({ system: ["S"], messages: [{ role: "user", content: "x" }], tools: TOOLS, runTool: async (_n, i) => { log.push("start"); await new Promise((r) => setTimeout(r, 5)); log.push("end"); return { text: String(i) }; } });
    expect(log).toEqual(["start", "end", "start", "end"]);
  });
});
