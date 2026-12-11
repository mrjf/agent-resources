import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { api, type Data, useAction, Dialog } from "./ui";
import { caseNumber } from "../src/domain";
import type { Finding, ImprovementPlan } from "../src/performance-model";

type Props = {
  d: Data;
  refresh: () => Promise<void>;
  openCase: (id: number) => void;
};
const nameOf = (d: Data, id: number) =>
  d.agents.find((a) => a.id === id)?.name ?? "Employee";

function PlanCard({ p, d, refresh, openCase }: Props & { p: ImprovementPlan }) {
  const action = useAction(),
    pending = p.samples.find((s) => s.result === "Pending");
  const [adding, setAdding] = useState(false);
  return (
    <article className="panel pip-card">
      <header>
        <div>
          <small>
            {nameOf(d, p.agentId)} · Plan #{p.id}
          </small>
          <h3>{p.practice}</h3>
        </div>
        <span className="pip-state">{p.state}</span>
      </header>
      <p>{p.finding}</p>
      <dl>
        <dt>Success criterion</dt>
        <dd>{p.success}</dd>
        <dt>Support</dt>
        <dd>{p.support}</dd>
        <dt>Review</dt>
        <dd>
          {p.reviewer} · {p.reviewOn}
          {p.state === "Active" &&
          p.reviewOn < new Date().toISOString().slice(0, 10)
            ? " · Overdue"
            : ""}
        </dd>
      </dl>
      <div className="pip-links">
        {p.caseIds.map((id) => (
          <button className="text-btn" key={id} onClick={() => openCase(id)}>
            {caseNumber(id)}
          </button>
        ))}
        {d.lessons.find((l) => l.ruleId === p.ruleId) && (
          <a
            href={
              "#training-room/" +
              d.lessons.find((l) => l.ruleId === p.ruleId)!.id
            }
          >
            Related practice <ArrowRight size={13} />
          </a>
        )}
      </div>
      <h4>
        {p.streak} of {p.target} consecutive work samples verified
      </h4>
      <ol className="pip-samples">
        {p.samples.map((s) => (
          <li key={s.reference}>
            <strong>{s.reference}</strong> · {s.result}
            <p>{s.observation}</p>
            {s.feedback && (
              <small>
                {s.reviewer} · {s.feedback}
              </small>
            )}
          </li>
        ))}
      </ol>
      {p.state === "Active" &&
        (pending ? (
          <form
            key={pending.reference}
            onSubmit={(e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              action.run(async () => {
                await api("/api/performance/review", {
                  ...values,
                  planId: p.id,
                  reference: pending.reference,
                });
                await refresh();
              });
            }}
          >
            <label>
              Review {pending.reference}
              <select name="result">
                <option value="Met">Meets the criterion</option>
                <option value="Missed">Needs another attempt</option>
              </select>
            </label>
            <label>
              Evidence and feedback
              <textarea
                name="feedback"
                required
                minLength={5}
                maxLength={1400}
                placeholder="What did you verify in the work? If it missed, explain what to change."
              />
            </label>
            <button className="btn primary" disabled={action.busy}>
              Record review
            </button>
          </form>
        ) : adding ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              action.run(async () => {
                await api("/api/performance/sample", {
                  ...values,
                  planId: p.id,
                });
                await refresh();
                setAdding(false);
              });
            }}
          >
            <label>
              Work reference
              <input
                name="reference"
                required
                minLength={3}
                maxLength={240}
                placeholder="Task, commit or thread event"
              />
            </label>
            <label>
              Observed work
              <textarea
                name="observation"
                required
                minLength={5}
                maxLength={1400}
              />
            </label>
            <button className="btn primary" disabled={action.busy}>
              Save work sample
            </button>
          </form>
        ) : (
          <button className="btn" onClick={() => setAdding(true)}>
            Add work sample
          </button>
        ))}
      {action.error}
    </article>
  );
}

export function Performance({ d, refresh, openCase }: Props) {
  const [draft, setDraft] = useState<Finding[] | null>(null),
    action = useAction();
  const covered = new Set(d.improvementPlans.flatMap((p) => p.caseIds));
  const groups = new Map<string, Finding[]>();
  for (const f of d.performanceFindings.filter((f) => !covered.has(f.caseId))) {
    const key = f.agentId + "/" + f.ruleId;
    const group = groups.get(key) ?? [];
    group.push(f);
    groups.set(key, group);
  }
  return (
    <div className="pip-page">
      <section className="panel pip-card">
        <h2>Evidence to review</h2>
        <p>
          Compare the reports with the underlying work. Open a plan when you can
          identify a change the agent can practice.
        </p>
        {[...groups.values()]
          .sort((a, b) => b.length - a.length)
          .map((g) => (
            <div className="pip-finding" key={g[0].caseId}>
              <div>
                <strong>{nameOf(d, g[0].agentId)}</strong>
                <small>
                  {g[0].ruleId} ·{" "}
                  {g.length === 1
                    ? "One report"
                    : g.length + " reports to compare"}
                </small>
                {g.map((f) => (
                  <button
                    className="pip-case"
                    key={f.caseId}
                    onClick={() => openCase(f.caseId)}
                  >
                    {caseNumber(f.caseId)} · {f.subject}
                  </button>
                ))}
              </div>
              <button className="btn" onClick={() => setDraft(g)}>
                Draft plan
              </button>
            </div>
          ))}
        {!groups.size && (
          <p>No unassigned reports identify an employee and a work issue.</p>
        )}
      </section>
      <h2>Improvement plans</h2>
      {!d.improvementPlans.length && (
        <p>
          New plans appear here with the agent’s next review and work samples.
        </p>
      )}
      {d.improvementPlans.map((p) => (
        <PlanCard key={p.id} {...{ p, d, refresh, openCase }} />
      ))}
      {draft && (
        <Dialog
          title={"Improvement plan for " + nameOf(d, draft[0].agentId)}
          onClose={() => setDraft(null)}
        >
          <form
            className="pip-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              action.run(async () => {
                await api("/api/performance/open", {
                  ...Object.fromEntries(f),
                  agentId: draft[0].agentId,
                  caseIds: f.getAll("caseId").map(Number),
                  target: Number(f.get("target")),
                });
                await refresh();
                setDraft(null);
              });
            }}
          >
            <fieldset>
              <legend>Cases you verified</legend>
              {draft.map((f) => (
                <label key={f.caseId}>
                  <input
                    type="checkbox"
                    name="caseId"
                    value={f.caseId}
                    defaultChecked
                  />{" "}
                  {caseNumber(f.caseId)} · {f.subject}
                </label>
              ))}
            </fieldset>
            {(
              [
                [
                  "finding",
                  "What happened?",
                  "Describe the observed behavior and its impact.",
                ],
                [
                  "practice",
                  "Change to practice",
                  "What should the agent do on its next assignment?",
                ],
                [
                  "success",
                  "Success criterion",
                  "What will you check in each work sample?",
                ],
                [
                  "support",
                  "Support for the agent",
                  "Name the lesson, reviewer or tool that will help.",
                ],
              ] as const
            ).map(([key, label, hint]) => (
              <label key={key}>
                {label}
                <textarea
                  name={key}
                  required
                  minLength={5}
                  maxLength={1400}
                  placeholder={hint}
                />
              </label>
            ))}
            <div className="pip-dates">
              <label>
                Consecutive checks
                <input
                  name="target"
                  type="number"
                  min="1"
                  max="10"
                  defaultValue={2}
                  required
                />
              </label>
              <label>
                Review date
                <input
                  name="reviewOn"
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  required
                />
              </label>
            </div>
            <button className="btn primary" disabled={action.busy}>
              Assign plan
            </button>
            {action.error}
          </form>
        </Dialog>
      )}
    </div>
  );
}
