import { fallbackContent as content } from "@/data/fallback-data";

type Article = { title: string; body: string; image?: string };
const editorial: Record<string, Article[]> = {
  Introduction: [
    { title: "Vision", body: content.vision.statement },
    {
      title: "Mission",
      body: content.mission.points
        .map(({ title, text }) => `**${title}** — ${text}`)
        .join("\n"),
    },
    {
      title: "Our values",
      body: content.pillars
        .map(({ title, text }) => `**${title}** — ${text}`)
        .join("\n"),
    },
  ],
  About: [{ title: "Corporate identity", body: content.aboutParagraphs[1] }],
};

export function publishedArticles(section: string): Article[] {
  return editorial[section] ?? [];
}
