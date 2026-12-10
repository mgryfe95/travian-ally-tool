import Link from "next/link";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { listKnowledge } from "@/lib/services/knowledge";
import { requirePermission } from "@/lib/session";
import { createTableAction, decideAction, saveDocAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requirePermission("ai.advice");
  const { t, locale } = await getT();
  const { error } = await searchParams;
  const k = await listKnowledge(db, user);
  const names = new Map((await db.user.findMany({ where: { id: { in: [...k.proposals.tables, ...k.proposals.docs, ...k.proposals.skills].map((x) => x.ownerId) } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const pill = (status: string, ai?: boolean) => <>{status !== "alliance" && <span className={`pill ${status === "proposed" ? "p-wait" : "p-none"}`} style={{ fontSize: 11 }}>{t(`knowledge.status.${status}` as MessageKey)}</span>} {ai && <span className="pill p-none" style={{ fontSize: 11 }}>{t("knowledge.byAi")}</span>}</>;
  const tables = (rows: typeof k.tables) => rows.length === 0 ? <p className="sub">{t("knowledge.none")}</p> : (
    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
      {rows.map((x) => <li key={x.id}><Link href={`/knowledge/t/${x.id}`}><b>{x.title}</b></Link> <span className="sub">· {t("knowledge.size", { rows: x.rows, cols: x.columns })} · {fmtDate(x.updatedAt, locale, { dateStyle: "short" })}</span> {pill(x.status, x.createdByAi)}{x.description && <div className="sub" style={{ fontSize: 12 }}>{x.description.slice(0, 160)}</div>}</li>)}
    </ul>
  );
  const docs = (rows: typeof k.docs) => rows.length === 0 ? <p className="sub">{t("knowledge.none")}</p> : (
    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
      {rows.map((x) => <li key={x.id}>📄 <Link href={`/knowledge/d/${x.id}`}>{x.title}</Link> <span className="sub">· {fmtDate(x.updatedAt, locale, { dateStyle: "short" })}</span> {pill(x.status, x.createdByAi)}</li>)}
    </ul>
  );
  const proposals = [
    ...k.proposals.tables.map((x) => ({ kind: "table", id: x.id, title: x.title, href: `/knowledge/t/${x.id}`, owner: x.ownerId, note: x.proposalNote })),
    ...k.proposals.docs.map((x) => ({ kind: "doc", id: x.id, title: x.title, href: `/knowledge/d/${x.id}`, owner: x.ownerId, note: x.proposalNote })),
    ...k.proposals.skills.map((x) => ({ kind: "skill", id: x.id, title: x.name, href: `/ai?tab=skills&s=${x.id}`, owner: x.ownerId, note: x.proposalNote })),
  ];
  return (
    <>
      <header>
        <div className="sub">{t("aichat.nav")}</div>
        <h1>{t("knowledge.title")}</h1>
        <p className="sub">{t("knowledge.intro")}</p>
      </header>
      {error && <p className="errtext" role="alert">{error}</p>}
      {proposals.length > 0 && (
        <section className="card warn" id="proposals" aria-labelledby="kn-prop">
          <h2 id="kn-prop">{t("knowledge.proposals")}</h2>
          <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: 10 }}>
            {proposals.map((p) => (
              <li key={`${p.kind}${p.id}`}>
                <div><span className="pill p-none" style={{ fontSize: 11 }}>{t(`knowledge.kind.${p.kind}` as MessageKey)}</span> <Link href={p.href}><b>{p.title}</b></Link> <span className="sub">· {names.get(p.owner) ?? "?"}</span></div>
                {p.note && <div className="sub">„{p.note}“</div>}
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <form action={decideAction}><input type="hidden" name="kind" value={p.kind} /><input type="hidden" name="id" value={p.id} /><input type="hidden" name="accept" value="1" /><button className="btn sm">{t("knowledge.accept")}</button></form>
                  <form action={decideAction}><input type="hidden" name="kind" value={p.kind} /><input type="hidden" name="id" value={p.id} /><input type="hidden" name="accept" value="0" /><button className="btn ghost sm">{t("knowledge.reject")}</button></form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="row" style={{ gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
        <form action={createTableAction} className="card" style={{ flex: "1 1 300px", display: "grid", gap: 8 }} aria-labelledby="kn-newt">
          <h2 id="kn-newt">{t("knowledge.newTable")}</h2>
          <label className="lbl" htmlFor="kn-tt">{t("knowledge.f.title")}</label><input id="kn-tt" name="title" className="field" required minLength={2} maxLength={120} />
          <label className="lbl" htmlFor="kn-td">{t("knowledge.f.description")}</label><input id="kn-td" name="description" className="field" maxLength={2000} />
          <p className="sub" style={{ fontSize: 12 }}>{t("knowledge.newTableHint")}</p>
          <div><button className="btn">{t("knowledge.create")}</button></div>
        </form>
        <form action={saveDocAction} className="card" style={{ flex: "1 1 300px", display: "grid", gap: 8 }} aria-labelledby="kn-newd">
          <h2 id="kn-newd">{t("knowledge.newDoc")}</h2>
          <input type="hidden" name="id" value="0" />
          <label className="lbl" htmlFor="kn-dt">{t("knowledge.f.title")}</label><input id="kn-dt" name="title" className="field" required minLength={2} maxLength={200} />
          <input type="hidden" name="body" value="" />
          <p className="sub" style={{ fontSize: 12 }}>{t("knowledge.newDocHint")}</p>
          <div><button className="btn">{t("knowledge.create")}</button></div>
        </form>
      </div>
      <section className="card" aria-labelledby="kn-all">
        <h2 id="kn-all">{t("knowledge.alliance")}</h2>
        {tables(k.tables.filter((x) => x.status === "alliance"))}
        <div style={{ marginTop: 8 }}>{docs(k.docs.filter((x) => x.status === "alliance"))}</div>
      </section>
      <section className="card" aria-labelledby="kn-mine">
        <h2 id="kn-mine">{t("knowledge.mine")}</h2>
        {tables(k.tables.filter((x) => x.status !== "alliance" && x.ownerId === user.id))}
        <div style={{ marginTop: 8 }}>{docs(k.docs.filter((x) => x.status !== "alliance" && x.ownerId === user.id))}</div>
      </section>
    </>
  );
}
