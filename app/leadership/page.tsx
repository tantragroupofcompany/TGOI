import Image from "next/image";
import Link from "next/link";
import { PublicPage } from "@/components/PublicPage";
import { getSiteContent } from "@/lib/content/site";
import { publicMetadata } from "@/data/site-meta";
export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/leadership",
  "Leadership",
  "Meet the Founder, CEO & Managing Director and Chairman of Tantra Group of Industries.",
);
export default async function Leadership() {
  const c = await getSiteContent();
  return (
    <PublicPage label="Company / Leadership" title="Group leadership">
      <div className="executive-grid">
        {c.leaderProfiles.map((p) => (
          <article key={p.id}>
            {p.photo ? (
              <Image
                src={p.photo}
                width={96}
                height={96}
                alt={p.photoAlt || p.name}
                unoptimized
              />
            ) : (
              <span className="executive-mark" aria-hidden="true">
                {p.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </span>
            )}
            <small>{p.role}</small>
            <h2>{p.name}</h2>
            <p>{c.leaderPreviews.find((l) => l.id === p.id)?.introduction}</p>
            <p>{p.biography}</p>
            {p.message && <blockquote>{p.message}</blockquote>}
          </article>
        ))}
      </div>
      <Link
        className="inline-block rounded-md bg-night-900 px-5 py-3 font-bold !text-white"
        href="/corporate/login"
      >
        Corporate Access
      </Link>
    </PublicPage>
  );
}
