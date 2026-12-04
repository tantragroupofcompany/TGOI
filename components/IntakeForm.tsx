"use client";
import { useState, type FormEvent } from "react";
export default function IntakeForm({
  job,
}: {
  job?: { id: string; title: string };
}) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        body: new FormData(form),
      });
      setMessage(
        res.ok
          ? job
            ? "Application received."
            : "Thank you. Your enquiry has been received."
          : (await res.json()).error,
      );
      if (res.ok) form.reset();
    } catch {
      setMessage("Could not submit. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="portal-form">
      <h2>{job ? "Apply for " + job.title : "Send an enquiry"}</h2>
      <input
        type="hidden"
        name="kind"
        value={job ? "application" : "enquiry"}
      />
      {job && <input type="hidden" name="job" value={job.id} />}
      <label hidden>
        Leave blank
        <input name="company_url" tabIndex={-1} autoComplete="off" />
      </label>
      <label>
        Full name
        <input name="name" required maxLength={160} />
      </label>
      <label>
        Email
        <input type="email" name="email" required maxLength={254} />
      </label>
      <label>
        Mobile number
        <input type="tel" name="mobile" required maxLength={22} />
      </label>
      {job ? (
        <>
          <label>
            Qualification
            <input name="qualification" required />
          </label>
          <label>
            Experience
            <input name="experience" required />
          </label>
          <label>
            Resume (PDF, maximum 1 MB)
            <input
              type="file"
              name="resume"
              accept="application/pdf"
              required
            />
          </label>
          <label>
            Cover letter
            <textarea name="letter" required maxLength={4000} />
          </label>
        </>
      ) : (
        <>
          <label>
            Subject
            <input name="subject" required />
          </label>
          <label>
            Enquiry type
            <select name="type">
              <option>Business</option>
              <option>General</option>
            </select>
          </label>
          <label>
            Message
            <textarea name="message" required maxLength={4000} />
          </label>
        </>
      )}
      <button disabled={busy}>
        {busy ? "Sending…" : job ? "Submit application" : "Send enquiry"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
