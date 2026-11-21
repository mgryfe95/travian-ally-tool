import Link from "next/link";
import { notFound } from "next/navigation";
import type { KnowledgeColumn } from "@prisma/client";
import { db } from "@/lib/db";
import type { MessageKey } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { COLUMN_TYPES, getTable, KnowledgeError } from "@/lib/services/knowledge";
import { requirePermission } from "@/lib/session";
import { addColumnAction, addRowAction, deleteColumnAction, deleteRowAction, deleteTableAction, proposeAction, updateRowAction, updateTableAction } from "../../actions";

export const dynamic = "force-dynamic";
const PAGE = 200;

function CellInput({ c, value, md }: { c: KnowledgeColumn; value?: unknown; md?: string }) {
  const name = `c_${c.id}`;
  const label = c.name;
  if (c.type === "md") return <textarea name={name} aria-label={label} className="field" rows={2} defaultValue={md ?? ""} />;
  if (c.type === "checkbox") return <><input type="hidden" name={name} value="" /><input type="checkbox" name={name} value="true" aria-label={label} defaultChecked={value === true} /></>;
  if (c.type === "select") {
    const opts = Array.isArray(c.options) ? (c.options as string[]) : [];
    return <select name={name} aria-label={label} className="field" defaultValue={value === undefined ? "" : String(value)}><option value="">–</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}{value !== undefined && !opts.includes(String(value)) && <option value={String(value)}>{String(value)}</option>}</select>;
  }
  const type = c.type === "number" ? "number" : c.type === "date" ? "date" : c.type === "url" ? "url" : "text";
  return <input name={name} aria-label={label} className="field" type={type} step={c.type === "number" ? "any" : undefined} defaultValue={value === undefined ? "" : String(value)} />;
}

export default async function TablePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; page?: string; error?: string; proposed?: string }> }) {
  const user = await requirePermission("ai.advice");
  const { t } = await getT();
  const sp = await searchParams;
  const id = Number((await params).id);
  const page = Math.max(0, Number(sp.page) || 0);
  const tb = await getTable(db, user, id, { offset: page * PAGE, limit: PAGE }).catch((e) => { if (e instanceof KnowledgeError) return null; throw e; });
  if (!tb) notFound();
  const edit = Number(sp.edit);
  const cols = tb.columns;
  const show = (c: KnowledgeColumn, r: (typeof tb.rows)[number]) => {
    if (c.type === "md") { const d = r.docs[String(c.id)]; return d ? <Link href={`/knowledge/d/${d.id}`} title={d.body.slice(0, 300)}>📄 {d.body.replace(/\s+/g, " ").slice(0, 60)}{d.body.length > 60 ? "…" : ""}</Link> : null; }
    const v = r.cells[String(c.id)];
    if (v === undefined || v === null) return null;
    if (c.type === "checkbox") return v ? "✓" : "–";
    if (c.type === "url") return <a href={String(v)} target="_blank" rel="noopener noreferrer nofollow">{String(v).replace(/^https?:\/\//, "").slice(0, 40)}</a>;
    return String(v);
  };
  return (
    <>
      <header>
        <Link href="/knowledge" style={{ fontSize: 13 }}>← {t("knowledge.title")}</Link>
        <h1>{tb.title} {tb.status !== "alliance" && <span className={`pill ${tb.status === "proposed" ? "p-wait" : "p-none"}`} style={{ fontSize: 12, verticalAlign: "middle" }}>{t(`knowledge.status.${tb.status}` as MessageKey)}</span>}</h1>
        {tb.description && <p className="sub">{tb.description}</p>}
        <p className="sub" style={{ fontSize: 12 }}>{t("knowledge.size", { rows: tb.total, cols: cols.length })}{tb.createdByAi ? ` · ${t("knowledge.byAi")}` : ""}</p>
      </header>
      {sp.error && <p className="errtext" role="alert">{sp.error}</p>}
      {sp.proposed && <p className="card soft" role="status">{t("knowledge.proposedDone")}</p>}
      <section className="card flush" aria-label={tb.title}>
        <div className="scroll"><table>
          <thead><tr>{cols.map((c) => (
            <th key={c.id}>{c.name} <span className="sub" style={{ fontWeight: 400, fontSize: 11 }}>{t(`knowledge.type.${c.type}` as MessageKey)}</span>
              {tb.editable && cols.length > 1 && <form action={deleteColumnAction} style={{ display: "inline" }}><input type="hidden" name="id" value={tb.id} /><input type="hidden" name="columnId" value={c.id} /><button className="btn ghost sm" aria-label={`${t("knowledge.deleteColumn")}: ${c.name}`} title={t("knowledge.deleteColumn")} style={{ minHeight: 0, padding: "0 6px" }}>×</button></form>}
            </th>))}{tb.editable && <th />}</tr></thead>
          <tbody>
            {tb.rows.map((r) => edit === r.id && tb.editable ? (
              <tr key={r.id} id={`r${r.id}`}><td colSpan={cols.length + 1}>
                <form action={updateRowAction} style={{ display: "grid", gap: 6 }}>
                  <input type="hidden" name="id" value={tb.id} /><input type="hidden" name="rowId" value={r.id} />
                  {cols.map((c) => <label key={c.id} style={{ display: "grid", gap: 2 }}><span className="lbl">{c.name}</span><CellInput c={c} value={r.cells[String(c.id)]} md={r.docs[String(c.id)]?.body} /></label>)}
                  <div className="row" style={{ gap: 6 }}><button className="btn sm">{t("knowledge.save")}</button><Link className="btn ghost sm" href={`/knowledge/t/${tb.id}`}>{t("knowledge.cancel")}</Link></div>
                </form>
              </td></tr>
            ) : (
              <tr key={r.id} id={`r${r.id}`}>
                {cols.map((c) => <td key={c.id} style={{ maxWidth: 320 }}>{show(c, r)}</td>)}
                {tb.editable && <td className="r" style={{ whiteSpace: "nowrap" }}>
                  <Link className="btn ghost sm" href={`/knowledge/t/${tb.id}?edit=${r.id}${page ? `&page=${page}` : ""}#r${r.id}`}>{t("knowledge.edit")}</Link>{" "}
                  <form action={deleteRowAction} style={{ display: "inline" }}><input type="hidden" name="id" value={tb.id} /><input type="hidden" name="rowId" value={r.id} /><button className="btn ghost sm" aria-label={t("knowledge.deleteRow")}>×</button></form>
                </td>}
              </tr>
            ))}
            {tb.rows.length === 0 && <tr><td colSpan={cols.length + 1} className="sub">{t("knowledge.noRows")}</td></tr>}
          </tbody>
        </table></div>
        {tb.total > PAGE && <p className="row" style={{ gap: 8, margin: 12 }}>{page > 0 && <Link href={`/knowledge/t/${tb.id}?page=${page - 1}`}>←</Link>}<span className="sub">{page * PAGE + 1}–{Math.min(tb.total, (page + 1) * PAGE)} / {tb.total}</span>{(page + 1) * PAGE < tb.total && <Link href={`/knowledge/t/${tb.id}?page=${page + 1}`}>→</Link>}</p>}
      </section>
      <div id="end" />
      {tb.editable && (
        <>
          <form action={addRowAction} className="card" aria-labelledby="kt-addrow" style={{ display: "grid", gap: 6 }}>
            <h2 id="kt-addrow">{t("knowledge.addRow")}</h2>
            <input type="hidden" name="id" value={tb.id} />
            <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
              {cols.map((c) => <label key={c.id} style={{ display: "grid", gap: 2, flex: c.type === "md" ? "1 1 100%" : "1 1 160px" }}><span className="lbl">{c.name}</span><CellInput c={c} /></label>)}
            </div>
            <div><button className="btn sm">{t("knowledge.add")}</button></div>
          </form>
          <div className="row" style={{ gap: 14, flexWrap: "wrap", alignItems: "flex-start" }}>
            <form action={addColumnAction} className="card" style={{ flex: "1 1 300px", display: "grid", gap: 6 }} aria-labelledby="kt-addcol">
              <h2 id="kt-addcol">{t("knowledge.addColumn")}</h2>
              <input type="hidden" name="id" value={tb.id} />
              <label className="lbl" htmlFor="kt-cn">{t("knowledge.f.columnName")}</label><input id="kt-cn" name="name" className="field" required maxLength={60} />
              <label className="lbl" htmlFor="kt-ct">{t("knowledge.f.columnType")}</label>
              <select id="kt-ct" name="type" className="field">{COLUMN_TYPES.map((x) => <option key={x} value={x}>{t(`knowledge.type.${x}` as MessageKey)}</option>)}</select>
              <label className="lbl" htmlFor="kt-co">{t("knowledge.f.options")}</label><input id="kt-co" name="options" className="field" placeholder="a, b, c" />
              <div><button className="btn sm">{t("knowledge.add")}</button></div>
            </form>
            <details className="card" style={{ flex: "1 1 300px" }}>
              <summary>{t("knowledge.settings")}</summary>
              <form action={updateTableAction} style={{ display: "grid", gap: 6, marginTop: 8 }}>
                <input type="hidden" name="id" value={tb.id} />
                <label className="lbl" htmlFor="kt-t">{t("knowledge.f.title")}</label><input id="kt-t" name="title" className="field" defaultValue={tb.title} />
                <label className="lbl" htmlFor="kt-d">{t("knowledge.f.description")}</label><textarea id="kt-d" name="description" className="field" rows={2} defaultValue={tb.description} />
                <div><button className="btn sm">{t("knowledge.save")}</button></div>
              </form>
              {tb.status === "private" && tb.ownerId === user.id && (
                <form action={proposeAction} style={{ display: "grid", gap: 6, marginTop: 12 }}>
                  <input type="hidden" name="kind" value="table" /><input type="hidden" name="id" value={tb.id} />
                  <label className="lbl" htmlFor="kt-pn">{t("knowledge.proposeNote")}</label><input id="kt-pn" name="note" className="field" maxLength={500} />
                  <div><button className="btn ghost sm">{t("knowledge.propose")}</button></div>
                </form>
              )}
              <form action={deleteTableAction} style={{ marginTop: 12 }}><input type="hidden" name="id" value={tb.id} /><button className="btn ghost sm">{t("knowledge.deleteTable")}</button></form>
            </details>
          </div>
        </>
      )}
    </>
  );
}
