/* eslint-disable @next/next/no-img-element -- managed local assets */
import type { ReactNode } from "react";
import { getDb } from "@/lib/db";
import { readPublicBackend } from "@/lib/content/public-read";
import { publishedArticles } from "@/data/editorial";
export function PublicPage({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="page-head">
        <div className="wrap">
          <div className="kicker">{label}</div>
          <h1 className="page-title">{title}</h1>
        </div>
      </header>
      <section className="paper">
        <div className="wrap">{children}</div>
      </section>
    </>
  );
}
export async function Published({ section }: { section: string }) {
  const rows =
    (await readPublicBackend(() =>
      getDb()
        .prepare(
          "SELECT title,body,image FROM editorial WHERE section=? AND published=1 ORDER BY updated_at DESC LIMIT 100",
        )
        .all(section),
    )) ?? publishedArticles(section);
  return (
    <>
      {rows.map((r, i) => (
        <article key={i}>
          <h2>{String(r.title)}</h2>
          {!!r.image && (
            <img src={String(r.image)} alt="" className="max-h-96" />
          )}
          {String(r.body)
            .split("\n")
            .map((line, n) =>
              line.startsWith("## ") ? (
                <h3 key={n} className="text-xl font-bold">
                  {line.slice(3)}
                </h3>
              ) : (
                <p key={n}>
                  {line
                    .split(/(\*\*[^*]+\*\*)/)
                    .map((t, k) =>
                      t.startsWith("**") ? (
                        <strong key={k}>{t.slice(2, -2)}</strong>
                      ) : (
                        t
                      ),
                    )}
                </p>
              ),
            )}
        </article>
      ))}
      {section === "Announcements" && !rows.length && (
        <p>No announcements have been published.</p>
      )}
    </>
  );
}
