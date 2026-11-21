"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { AppError, localizeError } from "@/lib/i18n/errors";
import { getLocale } from "@/lib/i18n/server";
import { ForbiddenError } from "@/lib/permissions";
import { addColumns, addRows, createTable, decide, deleteColumn, deleteDoc, deleteRow, deleteTable, propose, updateRow, updateTable, writeDoc, type ProposalKind } from "@/lib/services/knowledge";
import { requireUser } from "@/lib/session";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const num = (f: FormData, k: string) => Number(str(f, k));
async function fail(e: unknown, back: string): Promise<never> {
  if (!(e instanceof AppError || e instanceof ForbiddenError)) { console.error(e); throw e; }
  redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(localizeError(e, await getLocale()))}`);
}
/** Zellen aus dem Formular: Felder `c_<spalten-id>` */
const cellsOf = (f: FormData) => Object.fromEntries([...f.keys()].filter((k) => k.startsWith("c_")).map((k) => [k.slice(2), f.getAll(k).map(String).at(-1) ?? ""]));

export async function createTableAction(f: FormData) {
  const user = await requireUser();
  let id = 0;
  try { id = (await createTable(db, user, { title: str(f, "title"), description: str(f, "description") })).id; } catch (e) { await fail(e, "/knowledge"); }
  redirect(`/knowledge/t/${id}`);
}
export async function updateTableAction(f: FormData) {
  const user = await requireUser();
  const id = num(f, "id");
  try { await updateTable(db, user, id, { title: str(f, "title"), description: str(f, "description") }); } catch (e) { await fail(e, `/knowledge/t/${id}`); }
  redirect(`/knowledge/t/${id}`);
}
export async function deleteTableAction(f: FormData) {
  const user = await requireUser();
  try { await deleteTable(db, user, num(f, "id")); } catch (e) { await fail(e, `/knowledge/t/${num(f, "id")}`); }
  redirect("/knowledge");
}
export async function addColumnAction(f: FormData) {
  const user = await requireUser();
  const id = num(f, "id");
  try { await addColumns(db, user, id, [{ name: str(f, "name"), type: str(f, "type"), options: str(f, "options").split(",").map((s) => s.trim()).filter(Boolean) }]); } catch (e) { await fail(e, `/knowledge/t/${id}`); }
  redirect(`/knowledge/t/${id}`);
}
export async function deleteColumnAction(f: FormData) {
  const user = await requireUser();
  const id = num(f, "id");
  try { await deleteColumn(db, user, num(f, "columnId")); } catch (e) { await fail(e, `/knowledge/t/${id}`); }
  redirect(`/knowledge/t/${id}`);
}
export async function addRowAction(f: FormData) {
  const user = await requireUser();
  const id = num(f, "id");
  try { await addRows(db, user, id, [cellsOf(f)]); } catch (e) { await fail(e, `/knowledge/t/${id}`); }
  redirect(`/knowledge/t/${id}#end`);
}
export async function updateRowAction(f: FormData) {
  const user = await requireUser();
  const id = num(f, "id");
  try { await updateRow(db, user, num(f, "rowId"), cellsOf(f)); } catch (e) { await fail(e, `/knowledge/t/${id}`); }
  redirect(`/knowledge/t/${id}#r${num(f, "rowId")}`);
}
export async function deleteRowAction(f: FormData) {
  const user = await requireUser();
  const id = num(f, "id");
  try { await deleteRow(db, user, num(f, "rowId")); } catch (e) { await fail(e, `/knowledge/t/${id}`); }
  redirect(`/knowledge/t/${id}`);
}
export async function saveDocAction(f: FormData) {
  const user = await requireUser();
  const docId = num(f, "id");
  let id = 0;
  try { id = await writeDoc(db, user, { id: docId > 0 ? docId : undefined, title: str(f, "title"), body: str(f, "body") }); } catch (e) { await fail(e, docId > 0 ? `/knowledge/d/${docId}` : "/knowledge"); }
  redirect(`/knowledge/d/${id}?saved=1`);
}
export async function deleteDocAction(f: FormData) {
  const user = await requireUser();
  try { await deleteDoc(db, user, num(f, "id")); } catch (e) { await fail(e, `/knowledge/d/${num(f, "id")}`); }
  redirect("/knowledge");
}
const back = (kind: string, id: number) => (kind === "table" ? `/knowledge/t/${id}` : kind === "doc" ? `/knowledge/d/${id}` : "/ai?tab=skills");
export async function proposeAction(f: FormData) {
  const user = await requireUser();
  const kind = str(f, "kind") as ProposalKind;
  const id = num(f, "id");
  try { await propose(db, user, kind, id, str(f, "note")); } catch (e) { await fail(e, back(kind, id)); }
  redirect(`${back(kind, id)}${back(kind, id).includes("?") ? "&" : "?"}proposed=1`);
}
export async function decideAction(f: FormData) {
  const user = await requireUser();
  try { await decide(db, user, str(f, "kind") as ProposalKind, num(f, "id"), str(f, "accept") === "1"); } catch (e) { await fail(e, "/knowledge"); }
  redirect("/knowledge#proposals");
}
