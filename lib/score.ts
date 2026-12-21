// Lead scoring. Shared by the app and scripts/seed.ts, so keep it free of
// framework imports.

export type ScoreInput = {
  channels: string[];
  jobTitle: string;
  sentiment: "positive" | "neutral" | "negative" | null;
  hiringPosts: number;
  linkedinActive: boolean;
  relevantJobs: number;
  /** WhatsApp messages read plus emails opened. */
  opens: number;
};

export type ScorePart = { label: string; points: number; max: number; reason: string };

const DECISION_MAKER = /founder|cto|ceo|director|head|vp/i;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function scoreLead(i: ScoreInput): { score: number; parts: ScorePart[] } {
  const parts: ScorePart[] = [
    {
      label: "Reply",
      max: 40,
      points: i.sentiment === "positive" ? 40 : i.sentiment === "neutral" ? 22 : 0,
      reason: i.sentiment ? `Replied, ${i.sentiment}` : "No reply yet",
    },
  ];
  if (i.channels.includes("linkedin")) {
    parts.push(
      {
        label: "LinkedIn hiring posts",
        max: 20,
        points: Math.min(20, i.hiringPosts * 7),
        reason: `${i.hiringPosts} of the last 5 posts mention hiring`,
      },
      {
        label: "LinkedIn activity",
        max: 5,
        points: i.linkedinActive ? 5 : 0,
        reason: i.linkedinActive ? "Posted in the last 30 days" : "No posts in the last 30 days",
      },
    );
  }
  if (i.channels.includes("indeed")) {
    parts.push({
      label: "Indeed job listings",
      max: 20,
      points: Math.min(20, i.relevantJobs * 5),
      reason: i.relevantJobs ? `${plural(i.relevantJobs, "relevant open role")}` : "No relevant open roles",
    });
  }
  const senior = DECISION_MAKER.test(i.jobTitle);
  parts.push(
    {
      label: "Message engagement",
      max: 10,
      points: Math.min(10, i.opens * 3),
      reason: i.opens ? `${plural(i.opens, "message")} opened or read` : "Nothing opened yet",
    },
    {
      label: "Decision maker",
      max: 5,
      points: senior ? 5 : 0,
      reason: i.jobTitle,
    },
  );
  return { score: parts.reduce((s, p) => s + p.points, 0), parts };
}

export const ACTIVE_DAYS = 30;
