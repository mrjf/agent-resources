import type { Manual } from "./manual";
import { DeskError, type Store } from "./store";
import {
  acknowledgeReview,
  closeCycle,
  publishFeedback,
  startCycle,
  submitSelf,
  submitPeer,
  type PeerInput,
  type CycleInput,
  type FeedbackInput,
  type ReviewCycle,
  type SelfInput,
} from "./review-cycle-model";

export function reviewCycles(s: Store): ReviewCycle[] {
  return s.db
    .query<{ body: string }, []>(
      "SELECT body FROM review_cycles ORDER BY id DESC",
    )
    .all()
    .map((r) => JSON.parse(r.body));
}
export function myReviewCycles(s: Store, agentId: number) {
  const employees = new Map(s.agents().map((a) => [a.id, a.name]));
  return reviewCycles(s).flatMap((c) => {
    const review = c.reviews.find((r) => r.agentId === agentId);
    const peerRequests = c.peers
      .filter((p) => p.reviewerId === agentId)
      .map((p) => ({
        agentId: p.agentId,
        employee: employees.get(p.agentId),
        response: p.response,
        accepting:
          !p.response &&
          !c.closedAt &&
          !c.reviews.find((r) => r.agentId === p.agentId)?.decision,
      }));
    return review || peerRequests.length
      ? [
          {
            id: c.id,
            title: c.title,
            start: c.start,
            end: c.end,
            due: c.due,
            closedAt: c.closedAt,
            review: review ?? null,
            peerRequests,
          },
        ]
      : [];
  });
}
export function openReviewCycle(m: Manual, input: CycleInput, by: string) {
  const s = m.store;
  return s.db
    .transaction(() => {
      const all = reviewCycles(s),
        employees = s.agents(),
        c = startCycle(all, input, employees, by);
      if (!all.some((old) => old.id === c.id)) {
        s.db
          .query("INSERT INTO review_cycles(id,body) VALUES(?,?)")
          .run(c.id, JSON.stringify(c));
        for (const p of c.peers)
          m.notice(
            p.reviewerId,
            by,
            "Please send peer feedback about " +
              employees.find((a) => a.id === p.agentId)!.name +
              " for " +
              c.title +
              " by " +
              c.due +
              ". See your assignments in my_review_cycles.",
          );
        for (const r of c.reviews)
          m.notice(
            r.agentId,
            by,
            "Your self-review for " +
              c.title +
              " is due " +
              c.due +
              ". Submit an outcome, a work reference and a growth goal with submit_cycle_self_review.",
          );
      }
      return c;
    })
    .immediate();
}
function change(m: Manual, id: number, apply: (c: ReviewCycle) => boolean) {
  const s = m.store;
  return s.db
    .transaction(() => {
      const row = s.db
        .query<{ body: string }, [number]>(
          "SELECT body FROM review_cycles WHERE id=?",
        )
        .get(id);
      if (!row) throw new DeskError("Review cycle not found.", 404);
      const c: ReviewCycle = JSON.parse(row.body);
      if (apply(c))
        s.db
          .query("UPDATE review_cycles SET body=? WHERE id=?")
          .run(JSON.stringify(c), id);
      return c;
    })
    .immediate();
}
export function fileCycleSelfReview(m: Manual, agentId: number, v: SelfInput) {
  const c = change(m, v.cycleId, (c) => submitSelf(c, agentId, v));
  return c.reviews.find((r) => r.agentId === agentId)!;
}
export function fileCyclePeerReview(
  m: Manual,
  reviewerId: number,
  v: PeerInput,
) {
  const c = change(m, v.cycleId, (c) => submitPeer(c, reviewerId, v));
  return c.peers.find(
    (p) => p.agentId === v.agentId && p.reviewerId === reviewerId,
  )!;
}
export function shareCycleFeedback(
  m: Manual,
  v: FeedbackInput,
  by: string,
  officerId?: number,
) {
  if (officerId === v.agentId)
    throw new DeskError("Ask another reviewer to assess your work.", 403);
  return change(m, v.cycleId, (c) => {
    const changed = publishFeedback(c, v, by);
    if (changed)
      m.notice(
        v.agentId,
        by,
        "Your feedback and next goal for " +
          c.title +
          " are ready in my_review_cycles.",
      );
    return changed;
  });
}
export function receiveCycleFeedback(m: Manual, id: number, agentId: number) {
  const c = change(m, id, (c) => acknowledgeReview(c, agentId));
  return c.reviews.find((r) => r.agentId === agentId)!;
}
export function finishReviewCycle(m: Manual, id: number) {
  return change(m, id, closeCycle);
}
