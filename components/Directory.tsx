import Link from "next/link";
import type { PublicCompany } from "@/lib/content/types";
export default function Directory({
  companies,
}: {
  companies: PublicCompany[];
}) {
  return (
    <section className="directory">
      <div className="wrap">
        <div className="kicker">Group portfolio</div>
        <h2>Our business divisions</h2>
        <div className="directory-grid">
          {companies.map((c, i) => (
            <Link
              key={c.id}
              className="dir-card"
              href={"/company#division-" + c.id}
            >
              <small>DIVISION / {String(i + 1).padStart(2, "0")}</small>
              <strong>{c.name} ↗</strong>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
