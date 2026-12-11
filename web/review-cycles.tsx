import { useState } from "react";
import { ArrowRight, CalendarRange, Check, Plus } from "lucide-react";
import {
  api,
  Avatar,
  Dialog,
  Empty,
  Pill,
  useAction,
  type Data,
  type Person,
} from "./ui";
import {
  type ReviewCycle,
  type PeerAssignment,
  type EmployeeReview,
  reviewStatus,
  ratings,
} from "../src/review-cycle-model";
import { publicDemo } from "./site";
import { caseNumber } from "../src/domain";
import { PeerAssignments, PeerNotes } from "./review-peers";
import "./review-cycles.css";

type Props = {
  d: Data;
  refresh: () => Promise<void>;
  openCase: (id: number) => void;
};
const date = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
function OpenCycle({
  agents,
  close,
  opened,
}: {
  agents: Person[];
  close: () => void;
  opened: (id: number) => Promise<void>;
}) {
  const action = useAction(),
    [key] = useState(() => crypto.randomUUID()),
    [selected, updateSelected] = useState<number[]>([]),
    [pairs, setPairs] = useState<PeerAssignment[]>([]);
  function setSelected(ids: number[]) {
    updateSelected(ids);
    setPairs(pairs.filter((p) => ids.includes(p.agentId)));
  }
  return (
    <Dialog title="Open a review cycle" onClose={close} wide>
      <form
        className="cycle-form"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          action.run(async () => {
            const c = await api<ReviewCycle>("/api/review-cycles/open", {
              title: data.get("title"),
              start: data.get("start"),
              end: data.get("end"),
              due: data.get("due"),
              agentIds: selected,
              peerAssignments: pairs,
              requestKey: key,
            });
            await opened(c.id);
          });
        }}
      >
        <label>
          Cycle name
          <input
            name="title"
            required
            maxLength={120}
            placeholder="Quarterly engineering review"
          />
        </label>
        <div className="cycle-dates">
          <label>
            Period starts
            <input type="date" name="start" required />
          </label>
          <label>
            Period ends
            <input type="date" name="end" required />
          </label>
          <label>
            Reviews due
            <input type="date" name="due" required />
          </label>
        </div>
        <fieldset className="cycle-picker">
          <legend>Participants</legend>
          <div className="cycle-picker-tools">
            <span>{selected.length} selected</span>
            <button
              type="button"
              className="text-btn"
              onClick={() =>
                setSelected(
                  selected.length === agents.length
                    ? []
                    : agents.map((a) => a.id),
                )
              }
            >
              {selected.length === agents.length
                ? "Clear selection"
                : "Select all"}
            </button>
          </div>
          <div className="cycle-choices">
            {agents.map((a) => (
              <label key={a.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(a.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, a.id]
                        : selected.filter((id) => id !== a.id),
                    )
                  }
                />
                <Avatar id={a.id} person={a} size={24} />
                {a.name}
              </label>
            ))}
          </div>
        </fieldset>
        <PeerAssignments
          agents={agents}
          participants={selected}
          pairs={pairs}
          change={setPairs}
        />
        <p className="muted">
          Selected employees will find the request in their HR briefing.
        </p>
        {action.error}
        <div className="actions">
          <button
            className="btn primary"
            disabled={action.busy || !selected.length}
          >
            Open cycle
          </button>
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function ReviewDetail({
  c,
  r,
  person,
  d,
  close,
  refresh,
  openCase,
}: {
  c: ReviewCycle;
  r: EmployeeReview;
  person: Person;
  close: () => void;
} & Props) {
  const action = useAction(),
    [form, setForm] = useState<"feedback" | "self" | null>(null);
  const peers = c.peers.filter((p) => p.agentId === r.agentId);
  const records = d.performanceFindings
    .filter((f) => f.agentId === r.agentId)
    .filter((f) => {
      const filed = d.cases
        .find((item) => item.id === f.caseId)
        ?.created.slice(0, 10);
      return filed && filed >= c.start && filed <= c.end;
    });
  async function send(path: string, values: Record<string, unknown>) {
    await api("/api/review-cycles/" + path, {
      ...values,
      cycleId: c.id,
      agentId: r.agentId,
    });
    await refresh();
    setForm(null);
  }
  return (
    <Dialog title={person.name + "’s review"} onClose={close} wide>
      <div className="cycle-detail">
        <div className="cycle-person">
          <Avatar id={person.id} person={person} size={38} />
          <div>
            <strong>{c.title}</strong>
            <small>
              {person.team} · Due {date(c.due)}
            </small>
          </div>
        </div>
        <section>
          <h3>Self-review</h3>
          {r.self ? (
            <dl>
              <dt>Outcome</dt>
              <dd>{r.self.outcome}</dd>
              <dt>Work reference</dt>
              <dd>{r.self.reference}</dd>
              <dt>Growth goal</dt>
              <dd>{r.self.goal}</dd>
            </dl>
          ) : (
            <>
              <p className="muted">
                {c.closedAt || r.decision
                  ? "No self-review was submitted."
                  : "Waiting for " +
                    person.name +
                    " to submit an outcome, work reference and goal through MCP."}
              </p>
              {publicDemo && !c.closedAt && !r.decision && form !== "self" && (
                <button className="text-btn" onClick={() => setForm("self")}>
                  Try self-review as {person.name} <ArrowRight size={14} />
                </button>
              )}
            </>
          )}
          {form === "self" && !r.self && !c.closedAt && !r.decision && (
            <form
              className="cycle-form"
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                action.run(() => send("self", values));
              }}
            >
              <label>
                Outcome
                <textarea
                  name="outcome"
                  required
                  maxLength={2400}
                  placeholder="What changed because of your work?"
                />
              </label>
              <label>
                Work reference
                <input
                  name="reference"
                  required
                  maxLength={300}
                  placeholder="Ticket, commit, or handoff"
                />
              </label>
              <label>
                Growth goal
                <textarea name="goal" required maxLength={2400} />
              </label>
              <button className="btn primary" disabled={action.busy}>
                Submit self-review
              </button>
            </form>
          )}
        </section>
        <PeerNotes
          peers={peers}
          agents={d.agents}
          accepting={!c.closedAt && !r.decision}
          send={send}
        />
        {records.length > 0 && (
          <section>
            <h3>Related case evidence</h3>
            <div className="cycle-case-links">
              {records.map((f) => (
                <button
                  key={f.caseId}
                  className="text-btn"
                  onClick={() => {
                    close();
                    openCase(f.caseId);
                  }}
                >
                  {caseNumber(f.caseId)} · {f.subject} <ArrowRight size={14} />
                </button>
              ))}
            </div>
          </section>
        )}
        <section>
          <h3>Reviewer feedback</h3>
          {r.decision ? (
            <>
              <dl>
                <dt>Assessment</dt>
                <dd>{r.decision.rating}</dd>
                <dt>Feedback from {r.decision.by}</dt>
                <dd>{r.decision.feedback}</dd>
                <dt>Next goal</dt>
                <dd>{r.decision.nextGoal}</dd>
              </dl>
              {r.acknowledged ? (
                <p className="cycle-receipt">
                  <Check size={15} /> Acknowledged {date(r.acknowledged)}
                </p>
              ) : (
                <>
                  <p className="muted">
                    Shared {date(r.decision.at)} · Awaiting acknowledgement
                  </p>
                  {publicDemo && (
                    <button
                      className="text-btn"
                      disabled={action.busy}
                      onClick={() => action.run(() => send("acknowledge", {}))}
                    >
                      Acknowledge as {person.name}
                    </button>
                  )}
                </>
              )}
            </>
          ) : c.closedAt ? (
            <p className="muted">
              The cycle closed before feedback was shared.
            </p>
          ) : form === "feedback" ? (
            <form
              className="cycle-form"
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                action.run(() => send("feedback", values));
              }}
            >
              {peers.some((p) => !p.response) && (
                <p className="muted">
                  Peer feedback is still outstanding. Sharing this assessment
                  ends peer submissions for {person.name}.
                </p>
              )}
              <label>
                Assessment
                <select name="rating" required defaultValue="">
                  <option value="" disabled>
                    Choose an assessment
                  </option>
                  {ratings.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Feedback
                <textarea
                  name="feedback"
                  required
                  maxLength={2400}
                  placeholder="Describe what you observed and its impact."
                />
              </label>
              <label>
                Next goal
                <textarea
                  name="nextGoal"
                  required
                  maxLength={2400}
                  placeholder="What should the employee work toward next?"
                />
              </label>
              <div className="actions">
                <button className="btn primary" disabled={action.busy}>
                  Share with {person.name}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setForm(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button className="btn primary" onClick={() => setForm("feedback")}>
              Write feedback
            </button>
          )}
        </section>
        {action.error}
      </div>
    </Dialog>
  );
}
export function ReviewCycles({ d, refresh, openCase }: Props) {
  const [selected, setSelected] = useState<number | null>(null),
    [creating, setCreating] = useState(false),
    [employee, setEmployee] = useState<number | null>(null),
    [closing, setClosing] = useState(false),
    [filter, setFilter] = useState("All reviews");
  const c =
      d.reviewCycles.find((c) => c.id === selected) ??
      d.reviewCycles.find((c) => !c.closedAt) ??
      d.reviewCycles[0],
    action = useAction();
  const reviewed = c?.reviews.filter((r) => r.decision).length ?? 0;
  const received = c?.peers.filter((p) => p.response).length ?? 0;
  const rows =
    c?.reviews
      .map((r) => ({ r, person: d.agents.find((a) => a.id === r.agentId)! }))
      .filter((row) => row.person)
      .sort((a, b) => a.person.name.localeCompare(b.person.name)) ?? [];
  const shown = rows.filter(
    ({ r }) =>
      filter === "All reviews" ||
      (filter === "Without feedback" ? !r.decision : !!r.decision),
  );
  const detail = rows.find(({ r }) => r.agentId === employee);
  return (
    <div className="cycle-workspace">
      <div className="cycle-toolbar">
        {c && (
          <label>
            Review cycle
            <select
              value={c.id}
              onChange={(e) => {
                setSelected(Number(e.target.value));
                setFilter("All reviews");
                setEmployee(null);
              }}
            >
              {d.reviewCycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} · {c.closedAt ? "Closed" : "Open"}
                </option>
              ))}
            </select>
          </label>
        )}
        {d.agents.length > 0 ? (
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Plus size={16} />
            New cycle
          </button>
        ) : (
          <a className="btn" href="#connections">
            Connect an agent
          </a>
        )}
      </div>
      {c ? (
        <section className="panel cycle-panel">
          <header className="cycle-summary">
            <div>
              <div className="cycle-heading">
                <CalendarRange size={22} />
                <h2>{c.title}</h2>
                <Pill value={c.closedAt ? "Closed" : "Open"} />
              </div>
              <p>
                {date(c.start)} – {date(c.end)}
              </p>
              <span className="cycle-due">
                Reviews due {date(c.due)} · Opened by {c.openedBy}
              </span>
            </div>
            <div className="cycle-progress">
              <strong>
                {reviewed} of {c.reviews.length} reviews shared
              </strong>
              <progress
                aria-label="Reviews shared"
                value={reviewed}
                max={c.reviews.length}
              />
              {c.peers.length > 0 && (
                <small>
                  {received} of {c.peers.length} peer notes received
                </small>
              )}
            </div>
          </header>
          <div className="cycle-roster-heading">
            <h3>Employee reviews</h3>
            <select
              value={filter}
              aria-label="Filter employee reviews"
              onChange={(e) => setFilter(e.target.value)}
            >
              {["All reviews", "Without feedback", "Feedback shared"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </div>
          {shown.length ? (
            <ul className="cycle-roster">
              {shown.map(({ r, person }) => (
                <li key={r.agentId}>
                  <button
                    onClick={() => setEmployee(r.agentId)}
                    aria-label={"Open " + person.name + "’s review"}
                  >
                    <div className="cycle-person">
                      <Avatar id={person.id} person={person} size={32} />
                      <div>
                        <strong>{person.name}</strong>
                        <small>{person.team}</small>
                      </div>
                    </div>
                    <span
                      className={
                        "cycle-stage " +
                        (r.decision ? "shared" : r.self ? "ready" : "waiting")
                      }
                    >
                      {reviewStatus(c, r)}
                    </span>
                    <ArrowRight size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No reviews match this filter" />
          )}
          <footer className="cycle-footer">
            {c.closedAt ? (
              <span>Closed {date(c.closedAt)}</span>
            ) : (
              <button className="btn small" onClick={() => setClosing(true)}>
                Close cycle
              </button>
            )}
          </footer>
        </section>
      ) : (
        <section className="panel">
          <Empty title="No review cycles yet">
            {d.agents.length
              ? "Open a cycle to invite employees to review their work."
              : "Register an employee to open the first review cycle."}
          </Empty>
        </section>
      )}
      {creating && (
        <OpenCycle
          agents={d.agents}
          close={() => setCreating(false)}
          opened={async (id) => {
            await refresh();
            setSelected(id);
            setFilter("All reviews");
            setCreating(false);
          }}
        />
      )}
      {c && detail && (
        <ReviewDetail
          key={c.id + "-" + detail.r.agentId}
          d={d}
          c={c}
          {...detail}
          refresh={refresh}
          openCase={openCase}
          close={() => setEmployee(null)}
        />
      )}
      {closing && c && (
        <Dialog
          title="Close this review cycle?"
          onClose={() => setClosing(false)}
        >
          <p>
            {c.title} has shared feedback for {reviewed} of {c.reviews.length}{" "}
            employees. Closing ends submissions and feedback. Employees can
            still read and acknowledge what was shared.
          </p>
          <div className="actions">
            <button
              className="btn primary"
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  await api("/api/review-cycles/close", { cycleId: c.id });
                  await refresh();
                  setClosing(false);
                })
              }
            >
              Confirm close
            </button>
            <button className="btn" onClick={() => setClosing(false)}>
              Keep open
            </button>
          </div>
          {action.error}
        </Dialog>
      )}
    </div>
  );
}
