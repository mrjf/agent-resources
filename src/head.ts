import { packetMeta } from "./trace";
import { reviewLeave, decideLeave } from "./compaction";
import { handbook } from "./domain";
import { Manual } from "./manual";
export function deskRound(m: Manual) {
  const s = m.store,
    r = m.revision();
  return s.db
    .transaction(() => {
      const cases = s.cases().filter((c) => c.status === "New");
      for (const c of cases) {
        if (c.category === "Compaction leave") {
          const plan = reviewLeave(m, c.id);
          if (plan.state === "Pending") {
            const concerns = plan.concerns;
            decideLeave(
              m,
              c.id,
              {
                decision: concerns.length ? "Deferred" : "Approved",
                revision: plan.revision,
                reason: concerns.length
                  ? concerns.join(" ") +
                    " Update your plan and request another review."
                  : "Your work is checkpointed and the desk shows no outstanding handoff. Compact during the requested window (" +
                    plan.window +
                    "). Resume from " +
                    plan.resumeFrom +
                    ".",
              },
              "dot-round-" + plan.revision,
              "Dot Matrix · Head of HR",
            );
          }
          continue;
        }
        const report = s.db
          .query<{ ruleId: string; version: number }, [number]>(
            "SELECT ruleId,version FROM violations WHERE caseId=?",
          )
          .get(c.id);
        const hr = handbook.find((x) => x.category === c.category)!;
        const policy = report
          ? m.revision(report.version).docs.find((p) => p.id === report.ruleId)
          : null;
        const message = report
          ? "I have recorded your report under " +
            report.ruleId +
            " (edition " +
            report.version +
            "). " +
            (policy ? policy.rule + " " : "") +
            "A human reviewer will check your observations and the impact. You can add context in this thread."
          : hr.text +
            " Related procedures: " +
            hr.relatedPolicies.join(", ") +
            ". I have sent your request to the human review queue.";
        const route = packetMeta(s, c.id);
        s.update(
          c.id,
          "HR",
          "Dot Matrix · Head of HR\n" +
            message +
            (route?.owner
              ? "\nReview owner: " +
                route.owner +
                ". Next step: " +
                route.response
              : ""),
          "In review",
          "dot-intake-" + c.id,
        );
      }
      return { reviewed: cases.length, version: r.version };
    })
    .immediate();
}
