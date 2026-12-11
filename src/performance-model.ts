// Shared by the private desk and the in-browser fictional office.
import { z } from "zod";

const note = z.string().trim().min(5).max(1400);
const id = z.number().int().positive();
export const planFields = {
  agentId: id,
  caseIds: z.array(id).min(1).max(20),
  finding: note,
  practice: note,
  success: note,
  support: note,
  reviewOn: z.iso.date(),
  target: z.number().int().min(1).max(10),
};
export const sampleFields = {
  planId: id,
  reference: z.string().trim().min(3).max(240),
  observation: note,
};
export const reviewFields = {
  planId: id,
  reference: sampleFields.reference,
  result: z.enum(["Met", "Missed"]),
  feedback: note,
};
export const planSchema = z.object(planFields);
export const sampleSchema = z.object(sampleFields);
export const reviewSchema = z.object(reviewFields);
export type Finding = {
  caseId: number;
  agentId: number;
  ruleId: string;
  subject: string;
};
type Input = z.output<typeof planSchema>;
export type Sample = z.output<typeof sampleSchema> & {
  submittedBy: string;
  submittedAt: string;
  result: "Pending" | "Met" | "Missed";
  feedback?: string;
  reviewer?: string;
  reviewedAt?: string;
};
export type ImprovementPlan = Input & {
  id: number;
  ruleId: string;
  reviewer: string;
  opened: string;
  state: "Active" | "Completed";
  streak: number;
  samples: Sample[];
};

export function buildPlan(
  id: number,
  input: Input,
  reviewer: string,
  findings: Finding[],
  previous: ImprovementPlan[],
): ImprovementPlan {
  const v = planSchema.parse(input);
  v.caseIds = [...new Set(v.caseIds)].sort((a, b) => a - b);
  const records = v.caseIds.map((caseId) =>
    findings.find((f) => f.caseId === caseId && f.agentId === v.agentId),
  );
  const ruleId = records[0]?.ruleId;
  if (!ruleId || records.some((f) => f?.ruleId !== ruleId))
    throw Error("Select attributed case evidence for this agent and practice.");
  const prior = previous.find((p) =>
    p.caseIds.some((c) => v.caseIds.includes(c)),
  );
  if (prior) {
    if (
      prior.reviewer === reviewer &&
      JSON.stringify(planSchema.parse(prior)) === JSON.stringify(v)
    )
      return prior;
    throw Error(
      "A plan already covers one of these cases. Review that plan first.",
    );
  }
  if (
    previous.some(
      (p) =>
        p.agentId === v.agentId && p.ruleId === ruleId && p.state === "Active",
    )
  )
    throw Error("An active plan already covers this practice.");
  if (v.reviewOn < new Date().toISOString().slice(0, 10))
    throw Error("Choose a current or future review date.");
  return {
    ...v,
    id,
    ruleId,
    reviewer,
    opened: new Date().toISOString(),
    state: "Active",
    streak: 0,
    samples: [],
  };
}
export function addSample(
  p: ImprovementPlan,
  input: z.output<typeof sampleSchema>,
  author: string,
) {
  const v = sampleSchema.parse(input);
  const old = p.samples.find((s) => s.reference === v.reference);
  if (old && old.observation === v.observation && old.submittedBy === author)
    return;
  if (old)
    throw Error(
      "This work reference already has an observation. Use a different work sample.",
    );
  if (p.state !== "Active") throw Error("This plan is complete.");
  p.samples.push({
    ...v,
    submittedBy: author,
    submittedAt: new Date().toISOString(),
    result: "Pending",
  });
}
export function evaluateSample(
  p: ImprovementPlan,
  input: z.output<typeof reviewSchema>,
  reviewer: string,
) {
  const v = reviewSchema.parse(input),
    sample = p.samples.find((s) => s.reference === v.reference);
  if (!sample) throw Error("Submit the work reference before reviewing it.");
  if (
    sample.result === v.result &&
    sample.reviewer === reviewer &&
    sample.feedback === v.feedback
  )
    return;
  if (sample.result !== "Pending" || p.state !== "Active")
    throw Error("This review is already recorded.");
  if (p.samples.find((s) => s.result === "Pending") !== sample)
    throw Error("Review earlier work samples first.");
  Object.assign(sample, {
    result: v.result,
    feedback: v.feedback,
    reviewer,
    reviewedAt: new Date().toISOString(),
  });
  p.streak = v.result === "Met" ? p.streak + 1 : 0;
  if (p.streak >= p.target && p.samples.every((s) => s.result !== "Pending"))
    p.state = "Completed";
}
