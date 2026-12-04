import PageMessage from "@/components/PageMessage";
import PageHeader from "@/components/PageHeader";
import IntakeForm from "@/components/IntakeForm";
import { jobs } from "@/lib/portal";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Employment",
  description:
    "Explore careers and current openings with Tantra Group of Industries.",
  alternates: { canonical: "/employment" },
};
export default async function Employment() {
  const openings = await jobs().catch(() => null);
  return (
    <>
      <PageHeader
        eyebrow="Careers / TGOI"
        title="Employment"
        description="Explore opportunities across the group and apply directly to our team."
      />
      <section className="portal-panel">
        <h2>Current openings</h2>
        {openings === null && (
          <p>
            Openings are temporarily unavailable. Please check back shortly.
          </p>
        )}
        {openings?.length === 0 && (
          <p>
            There are no published vacancies at present. Please check back for
            new roles.
          </p>
        )}
        {openings?.map((job) => (
          <article key={job.id}>
            <h3>{job.title}</h3>
            <p>
              {job.category} · {job.location} · {job.employment}
            </p>
            <p>{job.description}</p>
            <h4>Responsibilities</h4>
            <p>{job.responsibilities}</p>
            <h4>Qualifications</h4>
            <p>{job.qualifications}</p>
            <details>
              <summary>Apply now</summary>
              <IntakeForm job={{ id: job.id, title: job.title }} />
            </details>
          </article>
        ))}
      </section>
      <PageMessage slug="employment" />
    </>
  );
}
