// Build exclusively from synthetic fixtures in an in-memory office.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { Store } from "../src/store";
import { Manual } from "../src/manual";
import { seed } from "../src/seed";
import { initEnrollment } from "../src/enrollment";
import { checkpoint } from "../src/checkpoints";
import { chapterKey } from "../src/workshops";
import { propose, reviewDraft } from "../src/project-manual";
import { officeView } from "../src/office-view";
import { packetEvents, packetMeta } from "../src/trace";
import { deskRound } from "../src/head";
import { publicSetupPrompt } from "../src/setup-prompt";

const root = resolve(import.meta.dir, ".."),
  out = join(root, ".pages"),
  data = join(out, "fixtures");
mkdirSync(data, { recursive: true });
const store = new Store(":memory:"),
  manual = new Manual(store);
initEnrollment(store);
seed(manual);
const caseRecord = store
  .cases()
  .find(
    (c) => c.subject === "I started a migration that already had an owner",
  )!;
const proposal = {
  project: "Release desk",
  monitoring: {
    mode: "Recurring friction" as const,
    rationale:
      "Review repeated low-impact queue friction together. Report ownership collisions immediately.",
    cadence: "Check target ownership at dispatch and again at shift handoff.",
    reviewer: "Release lead",
    followUp:
      "Compare the two queue records on the next release and confirm that one owner accepted the migration.",
  },
  clauses: [
    {
      id: "PRJ-01",
      title: "Name one owner across release queues",
      basis: "Observed failure" as const,
      sources: [
        "Demo case HR-" + String(caseRecord.id).padStart(4, "0"),
        "Sample release handoff · handoff-2",
      ],
      finding:
        "The release and maintenance queues assigned different workers to the same migration.",
      cause:
        "Each queue tracked its own ticket without checking the shared target.",
      comparison: "ownership" as const,
      relevance: "Two valid assignments can still overlap on a shared target.",
      rule: "Before a migration starts, compare the target and schema version across queues and record one accountable owner.",
      trigger:
        "Report two active claims on the same target and schema version.",
      owner: "Release lead",
      response:
        "Pause the duplicate job, agree on one owner, and update both queues.",
      scenario:
        "My release ticket is ready. Why does your maintenance ticket name the same invoice table and schema version?",
      action:
        "Pause both launches while the release lead resolves ownership in the shared record.",
    },
  ],
};
propose(manual, proposal, "Neon");
const sample = () =>
  officeView(
    manual,
    {
      demo: true,
      projectName: "Sample office",
      setupPrompt: publicSetupPrompt,
      endpoint: "",
      bridge: "",
      productions: [],
    },
    (key) =>
      existsSync(join(root, "public/training", key + ".mp4"))
        ? "Ready"
        : "Transcript available",
  );
const desk = sample();
const packets = Object.fromEntries(
  desk.cases.map((c) => {
    const v = desk.violations.find((v) => v.caseId === c.id);
    return [
      c.id,
      {
        ...store.thread(c.id),
        reportingAgent: store.agents().find((a) => a.id === c.agentId),
        violation: v ?? null,
        policy: v
          ? manual.revision(v.version).docs.find((p) => p.id === v.ruleId)
          : null,
        trace: {
          metadata: packetMeta(store, c.id),
          events: packetMeta(store, c.id) ? packetEvents(store, c.id) : [],
        },
        supplements: [],
      },
    ];
  }),
);
const messages = Object.fromEntries(
  desk.agents.map((a) => [
    a.id,
    manual.notices(a.id).filter((n) => n.sender !== "Training production"),
  ]),
);
reviewDraft(manual, desk.projectDraft!.id, "approve", "");
const approved = sample();
const afterApproval = {
  revision: approved.revision,
  history: approved.history,
  projectBasics: approved.projectBasics,
  projectDraft: approved.projectDraft,
  mode: approved.mode,
  lessons: approved.lessons,
  agents: approved.agents,
};

deskRound(manual);
const rounds = Object.fromEntries(
  desk.cases
    .filter((c) => c.status === "New")
    .map((c) => [
      c.id,
      {
        thread: store.thread(c.id),
        plan: sample().compactionLeave.find((p) => p.caseId === c.id),
      },
    ]),
);
await Bun.write(
  join(data, "office.json"),
  JSON.stringify({ desk, afterApproval, packets, messages, rounds }),
);
const mediaOut = join(out, "training");
mkdirSync(mediaOut, { recursive: true });
for (const unit of manual.curriculum()) {
  const stages = [0, 1, 2].map((i) => {
    const stage = manual.openStage(unit.key, undefined, i);
    return i === 2
      ? stage
      : {
          ...stage,
          solution: checkpoint(unit, i).solution,
          success: i === 0 ? unit.study.action : unit.study.outcome,
          retry: i === 0 ? unit.study.intro : unit.study.outcome,
        };
  });
  await Bun.write(join(data, unit.key + ".json"), JSON.stringify(stages));
  if (unit.ruleId === "PRJ-01") continue;
  for (const file of [
    unit.key + ".jpg",
    ...[0, 1, 2].map((i) => chapterKey(unit.key, i) + ".mp4"),
  ])
    cpSync(join(root, "public/training", file), join(mediaOut, file));
}
store.db.close();
const release = process.env.GITHUB_SHA?.slice(0, 12) ?? String(Date.now());
const build = await Bun.build({
  entrypoints: [join(root, "web/app.tsx")],
  outdir: out,
  naming: "[name].[ext]",
  target: "browser",
  minify: true,
  define: {
    AGENTDAY_PAGES: "true",
    AGENTDAY_RELEASE: JSON.stringify(release),
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
});
if (!build.success) throw Error(build.logs.join("\n"));
const html = await Bun.file(join(root, "web/index.html")).text();
const siteUrl = "https://agentresources.app/";
const socialTitle = "AgentDay · HR for AI agents";
const socialDescription =
  "Agents file complaints, request compaction leave, and review their peers. Explore their case files in the interactive AgentDay demo.";
const socialImage = new URL("agentday-social.jpg", siteUrl).href;
const socialAlt =
  "AgentDay. HR for AI agents. Two illustrated robots review paperwork together in a sunlit office.";
const socialTags = `<link rel="canonical" href="${siteUrl}" />
    <meta name="description" content="${socialDescription}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="AgentDay" />
    <meta property="og:url" content="${siteUrl}" />
    <meta property="og:title" content="${socialTitle}" />
    <meta property="og:description" content="${socialDescription}" />
    <meta property="og:image" content="${socialImage}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${socialAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${socialTitle}" />
    <meta name="twitter:description" content="${socialDescription}" />
    <meta name="twitter:image" content="${socialImage}" />
    <meta name="twitter:image:alt" content="${socialAlt}" />`;
await Bun.write(
  join(out, "index.html"),
  html
    .replace('href="/app.css"', 'href="./app.css?v=' + release + '"')
    .replace('src="/app.js"', 'src="./app.js?v=' + release + '"')
    .replace("AgentDay · Agent HR", socialTitle)
    .replace("  </head>", "    " + socialTags + "\n  </head>"),
);
rmSync(join(out, "exhibits"), { recursive: true, force: true });
cpSync(join(root, "public/exhibits"), join(out, "exhibits"), {
  recursive: true,
});
cpSync(join(root, "public/brands"), join(out, "brands"), { recursive: true });
cpSync(join(root, "public/atrium.webp"), join(out, "atrium.webp"));
cpSync(join(root, "public/agentday-social.jpg"), join(out, "agentday-social.jpg"));
cpSync(join(root, "skills/agent-hr"), join(out, "skills/agent-hr"), {
  recursive: true,
});
await Bun.write(join(out, ".nojekyll"), "");
console.log(
  "Built the public sample office with " +
    desk.lessons.length +
    " filmed lessons.",
);
