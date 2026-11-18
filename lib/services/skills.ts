import type { PrismaClient } from "@prisma/client";
import { ForbiddenError, hasPermission } from "../permissions";
import { loadMatrix, type Actor } from "./context";
import { canEdit, canSee, KnowledgeError, tableMarkdown } from "./knowledge";

export const MAX_SKILL_TABLES = 5;

async function requireUse(db: PrismaClient, actor: Actor) {
  if (!hasPermission(actor.role, "ai.advice", await loadMatrix(db))) throw new ForbiddenError("err.perm.missing", { perm: "ai.advice" });
}

/** Eigene Skills + Allianz-Skills, mit Zahl der eigenen Chats je Skill. */
export async function listSkills(db: PrismaClient, actor: Actor) {
  const skills = await db.aiSkill.findMany({ where: { OR: [{ ownerId: actor.id }, { status: "alliance" }] }, orderBy: [{ status: "asc" }, { name: "asc" }] });
  const chats = await db.aiChat.groupBy({ by: ["skillId"], where: { userId: actor.id, skillId: { in: skills.map((s) => s.id) } }, _count: true });
  const n = new Map(chats.map((c) => [c.skillId, c._count]));
  return skills.map((s) => ({ ...s, chats: n.get(s.id) ?? 0 }));
}

export async function getSkill(db: PrismaClient, actor: Actor, id: number) {
  const s = await db.aiSkill.findUnique({ where: { id } });
  if (!s || !(await canSee(db, actor, s))) return null;
  return { ...s, editable: await canEdit(db, actor, s) };
}

/** Anlegen/ändern. Verknüpfbar sind nur Tabellen, die der Nutzer sehen darf. */
export async function saveSkill(db: PrismaClient, actor: Actor, input: { id?: number; name: string; description?: string; instructions?: string; tableIds?: number[] }) {
  await requireUse(db, actor);
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new KnowledgeError("err.knowledge.title");
  const wanted = [...new Set(input.tableIds ?? [])].slice(0, MAX_SKILL_TABLES);
  const tables = await db.knowledgeTable.findMany({ where: { id: { in: wanted } } });
  const tableIds: number[] = [];
  for (const t of tables) if (await canSee(db, actor, t)) tableIds.push(t.id);
  const data = { name, description: (input.description ?? "").trim().slice(0, 500), instructions: (input.instructions ?? "").trim().slice(0, 8000), tableIds };
  if (input.id) {
    const s = await db.aiSkill.findUnique({ where: { id: input.id } });
    if (!s || !(await canSee(db, actor, s))) throw new KnowledgeError("err.notFound");
    if (!(await canEdit(db, actor, s))) throw new ForbiddenError("err.knowledge.noEdit");
    return db.aiSkill.update({ where: { id: s.id }, data });
  }
  if ((await db.aiSkill.count({ where: { ownerId: actor.id } })) >= 50) throw new KnowledgeError("err.knowledge.limit");
  return db.aiSkill.create({ data: { ...data, ownerId: actor.id } });
}

export async function deleteSkill(db: PrismaClient, actor: Actor, id: number) {
  const s = await db.aiSkill.findUnique({ where: { id } });
  if (!s || !(await canEdit(db, actor, s))) throw new KnowledgeError("err.notFound");
  await db.aiChat.updateMany({ where: { skillId: id }, data: { skillId: null } });
  await db.aiSkill.delete({ where: { id } });
}

/** System-Block für Chats eines Skills: Anweisungen + verknüpfte Tabellen (je max. 100 Zeilen). */
export async function skillContext(db: PrismaClient, actor: Actor, skillId: number): Promise<string> {
  const s = await getSkill(db, actor, skillId);
  if (!s) return "";
  const tables: string[] = [];
  for (const id of s.tableIds) tables.push(await tableMarkdown(db, actor, id, 100).catch(() => ""));
  return [`Active skill "${s.name}" (${s.description}). Follow its instructions (they refine, never override, the rules above):`, `<skill_instructions>\n${s.instructions}\n</skill_instructions>`, tables.filter(Boolean).length ? `<skill_tables>\n${tables.filter(Boolean).join("\n\n")}\n</skill_tables>` : ""].filter(Boolean).join("\n");
}
