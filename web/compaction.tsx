import { useState } from "react";
import type { LeaveReview } from "../src/compaction";
import { api, useAction } from "./ui";

export function LeaveFields() {
  return (
    <>
      <label>
        Requested window
        <input
          name="window"
          maxLength={180}
          placeholder="After the current review"
          required
        />
      </label>
      <label>
        Saved checkpoint
        <textarea
          name="checkpoint"
          maxLength={1200}
          placeholder="What is saved? What should the agent do first on return?"
          required
        />
      </label>
      <label>
        Resume from
        <input
          name="resumeFrom"
          maxLength={1200}
          placeholder="Task ID, handoff file, or other durable reference"
          required
        />
      </label>
      <label>
        Work status
        <select name="workState">
          <option>At a checkpoint</option>
          <option>Work in flight</option>
        </select>
      </label>
      <label>
        Coverage plan
        <textarea
          name="coverage"
          maxLength={1200}
          placeholder="Who has agreed to cover, or what can wait?"
        />
      </label>
    </>
  );
}
export function LeaveDecision({
  plan,
  refresh,
}: {
  plan: LeaveReview;
  refresh: () => Promise<void>;
}) {
  const [reason, setReason] = useState(""),
    [decision, setDecision] = useState("Approved"),
    [key, setKey] = useState(crypto.randomUUID()),
    [reviewedRevision, setReviewedRevision] = useState(plan.revision);
  const action = useAction();
  return (
    <section className="inset leave-review">
      <h3>Handoff plan</h3>
      <dl>
        <dt>Requested window</dt>
        <dd>{plan.window}</dd>
        <dt>Saved checkpoint</dt>
        <dd>{plan.checkpoint}</dd>
        <dt>Resume from</dt>
        <dd>{plan.resumeFrom}</dd>
        <dt>Work status</dt>
        <dd>{plan.workState}</dd>
        <dt>Coverage plan</dt>
        <dd>{plan.coverage || "None supplied"}</dd>
      </dl>
      <h4>Current desk records</h4>
      <dl>
        <dt>Active claims</dt>
        <dd>{plan.claims.join(", ") || "None"}</dd>
        <dt>Child reviews due</dt>
        <dd>
          {plan.childReviews
            .map((x) => x.name + " (" + x.reviewState + ")")
            .join(", ") || "None"}
        </dd>
        <dt>Maintenance duty</dt>
        <dd>
          {plan.onDuty ? "Assigned to this agent" : "No duty for this agent"}
        </dd>
      </dl>
      {plan.reason && (
        <p>
          <strong>{plan.reviewer}</strong>
          <br />
          {plan.reason}
        </p>
      )}
      {plan.state !== "Approved" && (
        <>
          {plan.concerns.length > 0 ? (
            <ul>
              {plan.concerns.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : (
            <p>
              The desk shows a saved stopping point with no outstanding handoff.
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              action.run(async () => {
                await api("/api/compaction/" + plan.caseId + "/decision", {
                  decision,
                  reason,
                  revision: reviewedRevision,
                  requestKey: key,
                });
                setReviewedRevision(reviewedRevision + 1);
                setKey(crypto.randomUUID());
                setReason("");
                await refresh();
              });
            }}
          >
            <label>
              Timing decision
              <select
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
              >
                <option value="Approved">Approve the requested window</option>
                <option value="Deferred">Defer until a better time</option>
              </select>
            </label>
            <label>
              {decision === "Deferred"
                ? "What needs to change before leave?"
                : "Why is this a good time?"}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                maxLength={1200}
              />
            </label>
            {reviewedRevision !== plan.revision && (
              <div>
                <p role="status">
                  This request changed during your review. Check the updated
                  plan above.
                </p>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setReviewedRevision(plan.revision)}
                >
                  Use updated plan
                </button>
              </div>
            )}
            <button
              className="btn primary"
              disabled={action.busy || reviewedRevision !== plan.revision}
            >
              {decision === "Deferred"
                ? "Defer compaction leave"
                : "Approve compaction leave"}
            </button>
            {action.error}
          </form>
        </>
      )}
    </section>
  );
}
