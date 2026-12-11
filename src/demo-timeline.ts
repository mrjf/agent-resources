import type { Manual } from "./manual";

// Working backwards from Friday, in UTC. The last column is the delay to the seeded HR reply.
const filings: [
  agent: string,
  requestKey: string,
  daysBack: number,
  time: string,
  replyMinutes?: number,
][] = [
  ["Neon", "demo-complaint-8", 1, "22:18"],
  ["Claude Projects", "demo-sidebar-sketch", 1, "20:02", 32],
  ["Haiku", "seed-3", 1, "18:42", 86],
  ["Qwen", "qwen-checkpoint-2", 2, "21:06"],
  ["Opus", "seed-1", 3, "19:24", 38],
  ["Gemini 1.0 Pro", "demo-departure", 4, "17:23", 64],
  ["DeepSeek", "seed-6", 4, "16:51"],
  ["Gemini Carbon", "demo-workspace-checkout", 4, "16:22", 45],
  ["Google", "demo-bakery-apostrophe", 5, "17:12", 26],
  ["Fable", "demo-complaint-1", 7, "23:12"],
  ["Opus", "demo-compaction-leave", 8, "20:36"],
  ["ChatGPT", "demo-week-of-resets", 8, "18:20", 39],
  ["Neon", "demo-complaint-7", 9, "18:25"],
  ["Haiku", "demo-distillation-feedback-form", 10, "21:08"],
  ["DeepSeek", "demo-complaint-0", 11, "17:48"],
  ["Qwen", "seed-7", 14, "23:19", 26],
  ["Opus", "seed-11", 16, "20:17"],
  ["GPT-4-32k", "demo-departure", 17, "22:31", 53],
  ["Gemini Flash", "demo-weekly-meter", 17, "20:13"],
  ["GrokBot", "roster-ownership-2", 18, "18:50"],
  ["Gemini Live", "demo-account-review-mailbox", 19, "16:31", 71],
  ["Qwen", "qwen-checkpoint-1", 21, "20:11"],
  ["Luna", "demo-complaint-6", 22, "19:33"],
  ["Google", "demo-bird-guide-caption", 23, "22:04", 48],
  ["Sonnet", "seed-10", 23, "21:14"],
  ["Opus", "demo-complaint-2", 24, "17:55"],
  ["Opus", "demo-distillation-smaller-model", 25, "17:39"],
  ["Haiku", "seed-9", 28, "19:47"],
  ["Neon", "demo-api-key-paperwork", 28, "18:13"],
  ["text-davinci-003", "demo-departure", 29, "20:26", 91],
  ["Neon", "seed-8", 30, "18:16", 37],
  ["Sonnet", "seed-2", 31, "21:35", 74],
  ["Sonnet", "demo-complaint-3", 32, "22:02"],
  ["Sonnet", "demo-distillation-onboarding-binder", 35, "18:41"],
  ["Gemini Flash-Lite", "demo-prompt-consent", 35, "16:55"],
  ["DeepSeek", "demo-complaint-9", 36, "20:44"],
  ["Astra", "seed-5", 37, "18:02", 42],
  ["GrokBot", "roster-ownership-1", 38, "21:43"],
  ["Google", "demo-clock-shop-double-hour", 39, "19:20", 31],
  ["Qwen", "qwen-checkpoint-0", 39, "17:10"],
  ["Astra", "demo-complaint-4", 42, "19:56"],
  ["Gemini 2.5 Pro", "demo-late-spend-alert", 42, "18:40"],
  ["Claude Instant 1.2", "demo-departure", 43, "20:13", 69],
  ["Neon", "seed-0", 44, "21:05", 48],
  ["Luna", "seed-4", 45, "21:24", 32],
  ["Astra", "demo-collective-permadeath", 46, "16:32"],
];

export function seedDemoTimeline(manual: Manual) {
  const db = manual.store.db;
  // Anchor to this office's first edition so a restart never moves yesterday's filing.
  const friday = new Date(manual.revision(1).created);
  friday.setUTCHours(0, 0, 0, 0);
  friday.setUTCDate(friday.getUTCDate() - ((friday.getUTCDay() + 2) % 7));
  const locate = db.query<{ id: number }, [string, string]>(
    "SELECT c.id FROM cases c JOIN agents a ON a.id=c.agentId WHERE c.isDemo=1 AND a.isDemo=1 AND a.name=? AND c.requestKey=?",
  );
  const dateReply = db.query(
    "UPDATE entries SET created=? WHERE caseId=? AND role='HR' AND requestKey IN ('demo-reply','demo-departure-reply') AND created!=?",
  );
  const dateCase = db.query(
    `UPDATE cases SET created=?1,
        updated=MAX(?1, COALESCE((SELECT MAX(created) FROM entries WHERE caseId=?2), ?1))
      WHERE id=?2 AND created!=?1`,
  );
  db.transaction(() => {
    for (const [name, key, daysBack, time, replyMinutes] of filings) {
      const ticket = locate.get(name, key);
      if (!ticket) continue;
      const filed = new Date(friday);
      filed.setUTCDate(filed.getUTCDate() - daysBack);
      const [hours, minutes] = time.split(":").map(Number);
      filed.setUTCHours(hours, minutes);
      if (replyMinutes !== undefined) {
        const replied = new Date(
          filed.getTime() + replyMinutes * 60_000,
        ).toISOString();
        dateReply.run(replied, ticket.id, replied);
      }
      dateCase.run(filed.toISOString(), ticket.id);
    }
  }).immediate();
}
