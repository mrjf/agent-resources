import {
  startCycle,
  submitSelf,
  submitPeer,
  publishFeedback,
  acknowledgeReview,
  closeCycle,
} from "../src/review-cycle-model";
import { buildPlan, addSample, evaluateSample } from "../src/performance-model";
import { matches } from "../src/check-response";
import type { ActivityKind, Answer } from "../src/checkpoints";
import type { Case, Entry } from "../src/domain";
import type { Data } from "./ui";
import { sitePath, fixturePath } from "./site";

type Packet = {
  ticket: Case;
  entries: Entry[];
  trace: { metadata: unknown; events: unknown[] };
  supplements: unknown[];
};
type Notice = { body: string; sender: string; created: string; id: number };
type Office = {
  desk: Data;
  afterApproval: Partial<Data>;
  packets: Record<number, Packet>;
  messages: Record<number, Notice[]>;
  rounds: Record<
    number,
    {
      thread: { ticket: Case; entries: Entry[] };
      plan?: Data["compactionLeave"][number];
    }
  >;
};
type Stage = {
  video: string;
  solution?: Answer;
  kind?: ActivityKind;
  success?: string;
  retry?: string;
  reference: { edition: number };
};
async function fixture<T>(name: string): Promise<T> {
  const response = await fetch(fixturePath(name));
  if (!response.ok)
    throw Error(
      "The sample office could not load. Reload this page to try again.",
    );
  return response.json();
}
let office: Promise<Office> | undefined;
const lessons = new Map<string, Promise<Stage[]>>();
function stages(key: string) {
  if (!/^[a-f0-9]{24}$/.test(key)) throw Error("Unknown lesson.");
  if (!lessons.has(key))
    lessons.set(
      key,
      fixture<Stage[]>(key).catch((e) => {
        lessons.delete(key);
        throw e;
      }),
    );
  return lessons.get(key)!;
}
function reply(o: Office, id: number, body: string, status: Case["status"]) {
  const p = o.packets[id],
    c = o.desk.cases.find((c) => c.id === id)!;
  c.status = status;
  c.updated = new Date().toISOString();
  p.ticket = { ...c };
  p.entries.push({
    id: (p.entries.at(-1)?.id ?? 0) + 1,
    caseId: id,
    role: "HR",
    body,
    created: c.updated,
  });
  return p;
}
export async function sampleApi(path: string, body?: any): Promise<unknown> {
  office ??= fixture<Office>("office").catch((e) => {
    office = undefined;
    throw e;
  });
  const o = await office,
    d = o.desk;
  const url = new URL(path, "https://sample.invalid"),
    parts = url.pathname.split("/"),
    section = parts[2],
    id = Number(parts[3]);
  switch (section) {
    case "desk":
      return structuredClone(d);
    case "manual":
      return id === o.afterApproval.revision?.version
        ? o.afterApproval.revision
        : initialRevision(o);
    case "lesson": {
      const stage = (await stages(parts[3]!))[
        Number(url.searchParams.get("checkpoint") ?? 0)
      ];
      if (!stage) throw Error("Unknown checkpoint.");
      const { solution, success, retry, ...response } = stage;
      return {
        ...response,
        reference: { ...response.reference, edition: d.revision.version },
        video: sitePath(stage.video),
      };
    }
    case "preview-quiz": {
      const task = (await stages(body.key))[body.checkpoint];
      if (!task?.kind || task.solution === undefined)
        throw Error("Unknown checkpoint.");
      const passed = matches(task.kind, body.answer, task.solution);
      return { passed, feedback: passed ? task.success : task.retry };
    }
    case "cases": {
      const packet = o.packets[id];
      if (!packet) throw Error("Unknown sample case.");
      if (body) return reply(o, id, body.body, body.status);
      if (parts[4] === "packet") return packet;
      if (parts[4] === "trace")
        return {
          events: packet.trace.events,
          metadata: packet.trace.metadata,
          offset: 0,
        };
      return { ...packet, trace: packet.trace.metadata };
    }
    case "review-cycles": {
      const by = "Demo reviewer";
      if (parts[3] === "open") {
        const c = startCycle(d.reviewCycles, body, d.agents, by);
        if (!d.reviewCycles.some((existing) => existing.id === c.id))
          d.reviewCycles.unshift(c);
        return c;
      }
      const c = d.reviewCycles.find((c) => c.id === body.cycleId);
      if (!c) throw Error("Review cycle not found.");
      switch (parts[3]) {
        case "peer":
          submitPeer(c, body.reviewerId, body);
          break;
        case "self":
          submitSelf(c, body.agentId, body);
          break;
        case "feedback":
          publishFeedback(c, body, by);
          break;
        case "acknowledge":
          acknowledgeReview(c, body.agentId);
          break;
        case "close":
          closeCycle(c);
          break;
        default:
          throw Error("Unknown review action.");
      }
      return c;
    }
    case "performance": {
      const reviewer = "Demo reviewer";
      if (parts[3] === "open") {
        const p = buildPlan(
          Math.max(0, ...d.improvementPlans.map((p) => p.id)) + 1,
          body,
          reviewer,
          d.performanceFindings,
          d.improvementPlans,
        );
        if (!d.improvementPlans.some((plan) => plan.id === p.id))
          d.improvementPlans.unshift(p);
        return p;
      }
      const plan = d.improvementPlans.find((p) => p.id === body.planId);
      if (!plan) throw Error("Plan not found.");
      if (parts[3] === "sample") addSample(plan, body, reviewer);
      else if (parts[3] === "review") evaluateSample(plan, body, reviewer);
      return plan;
    }
    case "compaction": {
      const plan = d.compactionLeave.find((p) => p.caseId === id);
      if (!plan || plan.state === "Approved" || plan.revision !== body.revision)
        throw Error("Reopen this plan to see its current decision.");
      Object.assign(plan, {
        state: body.decision,
        reason: body.reason,
        reviewer: "Demo reviewer",
        revision: plan.revision + 1,
      });
      reply(
        o,
        id,
        body.reason,
        body.decision === "Approved" ? "Resolved" : "In review",
      );
      return plan;
    }
    case "messages":
      return o.messages[id] ?? [];
    case "message": {
      const notes = (o.messages[body.agentId] ??= []);
      notes.unshift({
        id: Date.now(),
        body: body.body,
        sender: "Demo reviewer",
        created: new Date().toISOString(),
      });
      return {};
    }
    case "settings":
      d.mode = body.mode;
      return {};
    case "round": {
      let reviewed = 0;
      for (const c of d.cases.filter((c) => c.status === "New")) {
        const intake = o.rounds[c.id];
        if (!intake) continue;
        const entry = intake.thread.entries.at(-1);
        if (entry) reply(o, c.id, entry.body, intake.thread.ticket.status);
        if (intake.plan)
          Object.assign(
            d.compactionLeave.find((p) => p.caseId === c.id)!,
            intake.plan,
          );
        reviewed++;
      }
      return { reviewed };
    }
    case "project": {
      if (!d.projectDraft || d.projectDraft.state !== "Awaiting approval")
        throw Error("The sample draft has already been reviewed.");
      if (body.decision === "approve") {
        initialRevision(o);
        Object.assign(d, structuredClone(o.afterApproval));
      } else {
        d.projectDraft.state = "Changes requested";
        d.projectDraft.feedback = body.feedback;
      }
      return d.projectDraft;
    }
    default:
      throw Error("This operation is available in your local project office.");
  }
}
let first: Data["revision"] | undefined;
function initialRevision(o: Office) {
  return (first ??= o.desk.revision);
}
