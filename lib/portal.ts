import "server-only";
import { getDb } from "@/lib/db";
export const jobFields = [
  "title",
  "category",
  "description",
  "qualifications",
  "responsibilities",
  "employment",
  "location",
] as const;
export type Job = Record<(typeof jobFields)[number] | "id", string> & {
  published: number;
};
export async function jobs(onlyPublished = true) {
  const db = await getDb();
  return (await db
    .prepare(
      "SELECT * FROM jobs " +
        (onlyPublished ? "WHERE published=1 " : "") +
        "ORDER BY title",
    )
    .all()) as unknown as Job[];
}
export const slugs = [
  "home",
  "company",
  "introduction",
  "employment",
  "about",
  "contact",
  "announcements",
] as const;
export function field(form: FormData, key: string, max = 160) {
  const v = form.get(key);
  if (typeof v !== "string" || !v.trim() || v.length > max)
    throw new Error("Invalid " + key);
  return v.trim();
}

export const sections: Record<string, Record<string, string>> = {
  home: {
    image: "Homepage feature image",
    profile: "Parent company overview",
    purpose: "Vision and mission",
    highlights: "Group highlights",
  },
  company: {
    image: "Company feature image",
    overview: "Company profile",
    expansion: "Future expansion",
  },
  introduction: {
    profile: "Parent company",
    journey: "Company journey",
    purpose: "Vision and mission",
  },
  about: {
    profile: "Corporate identity",
    purpose: "Vision and mission",
    milestones: "Achievements and expansion",
  },
  employment: {},
  contact: {},
  announcements: {},
};
