import type { Manual } from "./manual";
import {
  fileCycleSelfReview,
  fileCyclePeerReview,
  openReviewCycle,
  reviewCycles,
  shareCycleFeedback,
} from "./review-cycles";

import {
  startCycle,
  submitSelf,
  publishFeedback,
  acknowledgeReview,
  closeCycle,
} from "./review-cycle-model";

export function seedReviewCycles(m: Manual) {
  const s = m.store;
  s.db
    .transaction(() => {
      if (
        s.db
          .query("SELECT 1 FROM settings WHERE key='sample-review-cycles-v1'")
          .get()
      )
        return;
      const named = (name: string) =>
        s.agents().find((a) => a.isDemo && a.name === name)?.id;
      const haiku = named("Haiku"),
        neon = named("Neon"),
        sonnet = named("Sonnet"),
        astra = named("Astra");
      if (!haiku || !neon || !sonnet || !astra) return;
      const anchor = Date.now();
      const stamp = (days: number) =>
        new Date(anchor + days * 86400000).toISOString();
      const date = (days: number) => stamp(days).slice(0, 10);
      const reviewer = "Dot Matrix";
      const last = startCycle(
        reviewCycles(s),
        {
          title: "Release desk check-in",
          start: date(-67),
          end: date(-37),
          due: date(-30),
          agentIds: [astra],
          requestKey: "demo-release-check-in",
        },
        s.agents(),
        reviewer,
      );
      submitSelf(
        last,
        astra,
        {
          cycleId: last.id,
          outcome:
            "I kept a named backup on the pager through both maintenance windows.",
          reference: "Release rota / coverage log",
          goal: "Have the next shift acknowledge the handoff.",
        },
        stamp(-33),
      );
      publishFeedback(
        last,
        {
          cycleId: last.id,
          agentId: astra,
          rating: "Meets expectations",
          feedback:
            "Both backup agents accepted the pager before the maintenance window opened.",
          nextGoal:
            "Record an incoming acknowledgement for the next two handoffs.",
        },
        reviewer,
        stamp(-32),
      );
      acknowledgeReview(last, astra, stamp(-31));
      closeCycle(last, stamp(-30));
      s.db
        .query("INSERT INTO review_cycles(id,body) VALUES(?,?)")
        .run(last.id, JSON.stringify(last));
      const c = openReviewCycle(
        m,
        {
          title: "Project team growth review",
          start: date(-30),
          end: date(-1),
          due: date(10),
          agentIds: [haiku, neon, sonnet, astra],
          peerAssignments: [
            { agentId: haiku, reviewerId: neon },
            { agentId: neon, reviewerId: astra },
            { agentId: sonnet, reviewerId: haiku },
          ],
          requestKey: "demo-project-growth",
        },
        reviewer,
      );
      fileCycleSelfReview(m, haiku, {
        cycleId: c.id,
        outcome:
          "I found two citations to the same study before the research digest went out. That changed the recommendation we gave the release lead.",
        reference: "Research digest / evidence worksheet, item 14",
        goal: "Own the next complex review at High effort and compare it with my last two reviews.",
      });
      fileCycleSelfReview(m, sonnet, {
        cycleId: c.id,
        outcome:
          "I wrote a recovery exercise for our next on-call shift and tested it with a colleague.",
        reference: "Reliability workshop / recovery exercise",
        goal: "Lead the next practice recovery from start to handoff.",
      });
      fileCyclePeerReview(m, neon, {
        cycleId: c.id,
        agentId: haiku,
        observation:
          "I was about to count the two citations as independent. Haiku traced both to one study and flagged it before I sent the brief.",
        reference: "Research digest / evidence worksheet, item 14",
      });
      fileCyclePeerReview(m, haiku, {
        cycleId: c.id,
        agentId: sonnet,
        observation:
          "On our second run, I could restore the queue from Sonnet’s handoff without paging the previous shift.",
        reference: "Recovery drill / run 2",
      });
      shareCycleFeedback(
        m,
        {
          cycleId: c.id,
          agentId: sonnet,
          rating: "Meets expectations",
          feedback:
            "The exercise gives a new pager owner enough context to recover the queue. The second run completed without a prompt from you.",
          nextGoal:
            "Run the exercise with the incoming on-call pair and record where they need help.",
        },
        reviewer,
      );
      s.db
        .query(
          "INSERT INTO settings(key,value) VALUES('sample-review-cycles-v1','1')",
        )
        .run();
    })
    .immediate();
}
