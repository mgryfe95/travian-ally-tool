import Link from "next/link";
import { notFound } from "next/navigation";
import { Md } from "@/components/Md";
import { db } from "@/lib/db";
import type { MessageKey } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { getDoc } from "@/lib/services/knowledge";
import { requirePermission } from "@/lib/session";
import { deleteDocAction, proposeAction, saveDocAction } from "../../actions";

export const dynamic = "force-dynamic";

/** Markdown-Seite (Wiki) – frei oder an eine Tabellenzeile geheftet. */
export default async function DocPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string; proposed?: string }> }) {
  const user = await requirePermission("ai.advice");
  const { t } = await getT();
  const sp = await searchParams;
  const d = await getDoc(db, user, Number((await params).id));
  if (!d) notFound();
  const status = d.table?.status ?? d.status;
  return (
    <>
      <header>
        {d.table ? <Link href={`/knowledge/t/${d.table.id}#r${d.rowId}`} style={{ fontSize: 13 }}>← {d.table.title}</Link> : <Link href="/knowledge" style={{ fontSize: 13 }}>← {t("knowledge.title")}</Link>}
        <h1>📄 {d.title} {status !== "alliance" && <span className={`pill ${status === "proposed" ? "p-wait" : "p-none"}`} style={{ fontSize: 12, verticalAlign: "middle" }}>{t(`knowledge.status.${status}` as MessageKey)}</span>}</h1>
      </header>
      {sp.error && <p className="errtext" role="alert">{sp.error}</p>}
      {sp.saved && <p className="sub" role="status">{t("knowledge.saved")}</p>}
      {sp.proposed && <p className="card soft" role="status">{t("knowledge.proposedDone")}</p>}
      <article className="card" style={{ whiteSpace: "pre-wrap" }}>{d.body ? <Md text={d.body} /> : <span className="sub">{t("knowledge.emptyDoc")}</span>}</article>
      {d.editable && (
        <details className="card" open={!d.body}>
          <summary>{t("knowledge.edit")}</summary>
          <form action={saveDocAction} style={{ display: "grid", gap: 6, marginTop: 8 }}>
            <input type="hidden" name="id" value={d.id} />
            <label className="lbl" htmlFor="kd-t">{t("knowledge.f.title")}</label><input id="kd-t" name="title" className="field" defaultValue={d.title} maxLength={200} />
            <label className="lbl" htmlFor="kd-b">{t("knowledge.f.body")}</label><textarea id="kd-b" name="body" className="field mono" rows={14} defaultValue={d.body} maxLength={20000} />
            <div><button className="btn sm">{t("knowledge.save")}</button></div>
          </form>
          {!d.rowId && d.status === "private" && d.ownerId === user.id && (
            <form action={proposeAction} style={{ display: "grid", gap: 6, marginTop: 12 }}>
              <input type="hidden" name="kind" value="doc" /><input type="hidden" name="id" value={d.id} />
              <label className="lbl" htmlFor="kd-pn">{t("knowledge.proposeNote")}</label><input id="kd-pn" name="note" className="field" maxLength={500} />
              <div><button className="btn ghost sm">{t("knowledge.propose")}</button></div>
            </form>
          )}
          {!d.rowId && <form action={deleteDocAction} style={{ marginTop: 12 }}><input type="hidden" name="id" value={d.id} /><button className="btn ghost sm">{t("knowledge.deleteDoc")}</button></form>}
        </details>
      )}
    </>
  );
}
