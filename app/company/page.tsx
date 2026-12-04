import PageImage from "@/components/PageImage";
import PageMessage from "@/components/PageMessage";
import type { Metadata } from "next";
import Image from "next/image";
import PageHeader from "@/components/PageHeader";
import SectionHeading from "@/components/SectionHeading";
import CompanyCard from "@/components/CompanyCard";
import Reveal from "@/components/Reveal";
import { getSiteContent } from "@/lib/content/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/company" },
  title: "Our Companies",
  description:
    "Discover the businesses and ventures being developed under the Tantra Group of Industries (TGOI) umbrella, including the Shoptantra marketplace.",
  openGraph: {
    images: ["/images/tgoi-logo.webp"],
    title: "Our Companies | Tantra Group of Industries",
    description:
      "Discover the businesses and ventures being developed under the TGOI umbrella.",
    type: "website",
  },
};

export default async function CompaniesPage() {
  const content = await getSiteContent();
  const companiesList = content.companies;
  const featured = companiesList;
  const flagship = companiesList.find(
    (c) => c.id === "shoptantra" || c.featured,
  );

  return (
    <>
      <PageHeader
        eyebrow="Companies"
        title="OUR COMPANIES"
        description="Discover the businesses and ventures being developed under TANTRA GROUP OF INDUSTRIES."
      />

      <PageImage page="company" />
      {/* Company Introduction */}
      <PageMessage slug="company" section="overview">
        <section className="bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <SectionHeading
                eyebrow="Who We Build"
                title="A Growing Portfolio of Businesses"
                description="Tantra Group of Industries builds, nurtures, and scales independent companies across commerce, technology, and services. Each business shares the group's standards — innovation, integrity, and a commitment to long-term value."
              />
            </Reveal>
          </div>
        </section>
      </PageMessage>

      {/* Featured Companies */}
      <section className="bg-slate-50 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading
              eyebrow="Our Companies"
              title="OUR BUSINESS VERTICALS"
              description="The businesses currently operating under the TGOI umbrella."
              align="center"
            />
          </Reveal>

          <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-8 sm:grid-cols-2">
            {featured.map((companyItem) => (
              <CompanyCard
                key={companyItem.id}
                company={companyItem}
                ctaLabel={`VISIT ${companyItem.name}`}
              />
            ))}
          </div>
        </div>
      </section>
      {/* Flagship spotlight */}
      {flagship && (
        <section className="relative overflow-hidden bg-night-950 py-16 text-white lg:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-glow-gold"
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
              <Reveal>
                <div className="flex items-center justify-center rounded-2xl bg-white/5 p-10 ring-1 ring-white/10">
                  <Image
                    src={flagship.logo}
                    alt={`${flagship.name} logo`}
                    width={300}
                    height={90}
                    className="h-20 w-auto"
                    unoptimized
                  />
                </div>
              </Reveal>

              <Reveal delay={120}>
                <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-gold-400">
                  <span aria-hidden="true" className="h-px w-8 bg-current" />
                  Flagship Company
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-gold-300"
                  />
                  {String(flagship.status).toUpperCase() === "LIVE"
                    ? "Operational"
                    : "Coming Soon"}
                </p>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  {flagship.name}
                </h2>
                <p className="mt-3 text-sm font-bold uppercase tracking-wide text-gold-300">
                  {flagship.category}
                </p>
                <p className="mt-5 leading-relaxed text-slate-300">
                  {flagship.description}
                </p>
                <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div className="rounded-lg bg-white/5 p-4 ring-1 ring-white/10">
                    <dt className="text-xs uppercase tracking-wider text-slate-400">
                      Status
                    </dt>
                    <dd className="mt-1 font-semibold text-emerald-300">
                      {String(flagship.status).toUpperCase() === "LIVE"
                        ? "Operational"
                        : "Development"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-white/5 p-4 ring-1 ring-white/10">
                    <dt className="text-xs uppercase tracking-wider text-slate-400">
                      Founded
                    </dt>
                    <dd className="mt-1 font-semibold">
                      {flagship.founded || "—"}
                    </dd>
                  </div>
                </dl>
                <a
                  href={flagship.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-8 inline-flex items-center justify-center gap-2 rounded-md bg-gold-500 px-7 py-3.5 text-sm font-bold tracking-wide text-night-950 shadow-lg shadow-gold-500/20 transition hover:bg-gold-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-300 focus-visible:ring-offset-2 focus-visible:ring-offset-night-950"
                >
                  VISIT {flagship.name}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d="M7 17 17 7M9 7h8v8" />
                  </svg>
                </a>
              </Reveal>
            </div>
          </div>
        </section>
      )}

      {/* Future Expansion */}
      <PageMessage slug="company" section="expansion">
        <section className="bg-white py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <SectionHeading
                eyebrow="Looking Ahead"
                title="BUILDING THE FUTURE"
                description="Tantra Group of Industries is committed to developing and supporting future ventures across different industries. New businesses will be announced here as they are launched."
                align="center"
              />
            </Reveal>
          </div>
        </section>
      </PageMessage>
      <PageMessage slug="company" />
    </>
  );
}
