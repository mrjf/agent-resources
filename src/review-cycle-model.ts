import { z } from "zod";

export class ReviewCycleError extends Error {}

const id = z.number().int().positive();
const note = z.string().trim().min(1).max(2400);
export const cycleFields = {
  title: z.string().trim().min(1).max(120),
  start: z.iso.date(),
  end: z.iso.date(),
  due: z.iso.date(),
  agentIds: z.array(id).min(1).max(500),
  peerAssignments: z
    .array(z.object({ agentId: id, reviewerId: id }))
    .max(1000)
    .optional(),
  requestKey: z.string().trim().min(1).max(120),
};
export const cycleInput = z.object(cycleFields);
export const selfReviewFields = {
  cycleId: id,
  outcome: note,
  reference: z.string().trim().min(1).max(300),
  goal: note,
};
export const peerFields = {
  cycleId: id,
  agentId: id,
  observation: note,
  reference: z.string().trim().min(1).max(300),
};
export const peerInput = z.object(peerFields);
export type PeerInput = z.infer<typeof peerInput>;
export type PeerAssignment = { agentId: number; reviewerId: number };
export type PeerRequest = PeerAssignment & {
  response: { observation: string; reference: string; at: string } | null;
};
export const ratings = [
  "Meets expectations",
  "Exceeds expectations",
  "Needs support",
] as const;
export const feedbackFields = {
  cycleId: id,
  agentId: id,
  rating: z.enum(ratings),
  feedback: note,
  nextGoal: note,
};
export const selfInput = z.object(selfReviewFields);
export const feedbackInput = z.object(feedbackFields);
export type SelfInput = z.infer<typeof selfInput>;
export type FeedbackInput = z.infer<typeof feedbackInput>;
export type CycleInput = z.infer<typeof cycleInput>;
export type EmployeeReview = {
  agentId: number;
  self: (Omit<SelfInput, "cycleId"> & { at: string }) | null;
  decision:
    | (Omit<FeedbackInput, "cycleId" | "agentId"> & { by: string; at: string })
    | null;
  acknowledged: string | null;
};
export type ReviewCycle = Omit<CycleInput, "agentIds" | "peerAssignments"> & {
  id: number;
  openedBy: string;
  closedAt: string | null;
  reviews: EmployeeReview[];
  peers: PeerRequest[];
};
export function startCycle(
  existing: ReviewCycle[],
  input: CycleInput,
  employees: { id: number }[],
  by: string,
): ReviewCycle {
  const v = cycleInput.parse(input);
  if (v.end < v.start || v.due < v.end)
    throw new ReviewCycleError(
      "The review period must end on or after its start, and the due date must be on or after its end.",
    );
  const ids = [...new Set(v.agentIds)].sort((a, b) => a - b);
  if (ids.some((id) => !employees.some((a) => a.id === id)))
    throw new ReviewCycleError("Choose registered employees for this cycle.");
  const assignments = [...(v.peerAssignments ?? [])].sort(
    (a, b) => a.agentId - b.agentId || a.reviewerId - b.reviewerId,
  );
  const pairKeys = assignments.map((p) => p.agentId + "/" + p.reviewerId);
  if (new Set(pairKeys).size !== pairKeys.length)
    throw new ReviewCycleError(
      "Each peer may review an employee once per cycle.",
    );
  for (const p of assignments) {
    if (
      !ids.includes(p.agentId) ||
      !employees.some((e) => e.id === p.reviewerId) ||
      p.agentId === p.reviewerId
    )
      throw new ReviewCycleError(
        "Assign a different registered peer to a participant in this cycle.",
      );
  }
  const prior = existing.find((c) => c.requestKey === v.requestKey);
  if (prior) {
    if (
      prior.title !== v.title ||
      prior.start !== v.start ||
      prior.end !== v.end ||
      prior.due !== v.due ||
      prior.openedBy !== by ||
      prior.peers.map((p) => p.agentId + "/" + p.reviewerId).join(",") !==
        pairKeys.join(",") ||
      prior.reviews.map((r) => r.agentId).join(",") !== ids.join(",")
    )
      throw new ReviewCycleError(
        "This request key belongs to a different review cycle.",
      );
    return prior;
  }
  const { agentIds: _, peerAssignments: _peers, ...details } = v;
  return {
    ...details,
    id: Math.max(0, ...existing.map((c) => c.id)) + 1,
    openedBy: by,
    closedAt: null,
    peers: assignments.map((p) => ({ ...p, response: null })),
    reviews: ids.map((agentId) => ({
      agentId,
      self: null,
      decision: null,
      acknowledged: null,
    })),
  };
}
export function participant(c: ReviewCycle, agentId: number) {
  const r = c.reviews.find((r) => r.agentId === agentId);
  if (!r)
    throw new ReviewCycleError(
      "No review is assigned to this employee in this cycle.",
    );
  return r;
}
export function submitSelf(
  c: ReviewCycle,
  agentId: number,
  input: SelfInput,
  at = new Date().toISOString(),
) {
  const { outcome, reference, goal } = selfInput.parse(input),
    r = participant(c, agentId);
  if (
    r.self?.outcome === outcome &&
    r.self.reference === reference &&
    r.self.goal === goal
  )
    return false;
  if (c.closedAt || r.decision || r.self)
    throw new ReviewCycleError("This self-review is already final.");
  r.self = { outcome, reference, goal, at };
  return true;
}
export function submitPeer(
  c: ReviewCycle,
  reviewerId: number,
  input: PeerInput,
) {
  const { agentId, observation, reference } = peerInput.parse(input);
  const p = c.peers.find(
    (p) => p.agentId === agentId && p.reviewerId === reviewerId,
  );
  if (!p) throw new ReviewCycleError("You do not have this peer assignment.");
  if (
    p.response?.observation === observation &&
    p.response.reference === reference
  )
    return false;
  if (c.closedAt || p.response || participant(c, agentId).decision)
    throw new ReviewCycleError("This peer review is already final.");
  p.response = { observation, reference, at: new Date().toISOString() };
  return true;
}
export function publishFeedback(
  c: ReviewCycle,
  input: FeedbackInput,
  by: string,
  at = new Date().toISOString(),
) {
  const v = feedbackInput.parse(input),
    r = participant(c, v.agentId);
  if (
    r.decision?.by === by &&
    r.decision.rating === v.rating &&
    r.decision.feedback === v.feedback &&
    r.decision.nextGoal === v.nextGoal
  )
    return false;
  if (c.closedAt || r.decision)
    throw new ReviewCycleError("This review is already final.");
  r.decision = {
    rating: v.rating,
    feedback: v.feedback,
    nextGoal: v.nextGoal,
    by,
    at,
  };
  return true;
}
export function acknowledgeReview(
  c: ReviewCycle,
  agentId: number,
  at = new Date().toISOString(),
) {
  const r = participant(c, agentId);
  if (!r.decision)
    throw new ReviewCycleError("Feedback has not been shared yet.");
  if (r.acknowledged) return false;
  r.acknowledged = at;
  return true;
}
export function closeCycle(c: ReviewCycle, at = new Date().toISOString()) {
  if (c.closedAt) return false;
  c.closedAt = at;
  return true;
}
export function reviewStatus(c: ReviewCycle, r: EmployeeReview) {
  if (r.acknowledged) return "Acknowledged";
  if (r.decision) return "Feedback shared";
  if (c.closedAt) return "Closed without feedback";
  if (!r.self) return "Awaiting self-review";
  if (c.peers.some((p) => p.agentId === r.agentId && !p.response))
    return "Awaiting peer feedback";
  return "Ready for feedback";
}
