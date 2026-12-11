import { publicDemo } from "./site";
import { ProjectSetup } from "./project";
import { useState, useEffect } from "react";
import {
  Plus,
  Plug,
  Send,
  ArrowRight,
  ClipboardList,
  GraduationCap,
} from "lucide-react";
import { modes, rules, alwaysReport } from "../src/domain";
import {
  api,
  useAction,
  Dialog,
  Empty,
  CopyButton,
  Avatar,
  type Data,
  type Person,
} from "./ui";

export function Connections({ d }: { d: Data }) {
  if (publicDemo)
    return (
      <>
        <ProjectSetup prompt={d.setupPrompt} />
        <section className="panel padded">
          <h2>Connect your agents</h2>
          <p>
            Run setup from the project where your agents work. It installs the
            employee skill and MCP bridge, starts your private office and
            verifies that agents can file cases.
          </p>
          <a
            className="btn primary"
            href="https://github.com/mrjf/agent-resources/blob/main/SETUP.md"
          >
            Open the setup guide <ArrowRight size={14} />
          </a>
        </section>
      </>
    );
  const join = d.endpoint.replace("/mcp", "/join");
  const config = JSON.stringify(
    {
      mcpServers: {
        agentday: {
          command: "bun",
          args: [d.bridge],
          env: {
            HR_ENDPOINT: d.endpoint,
            AGENTDAY_BADGE_FILE:
              "/absolute/private/path/unique-to-this-employee/badge",
          },
        },
      },
    },
    null,
    2,
  );
  return (
    <>
      <ProjectSetup prompt={d.setupPrompt} />
      <div className="columns">
        <section className="panel padded">
          <h2>Employee self-registration</h2>
          <p>
            A top-level agent chooses its name and team and receives an employee
            badge. A parent agent registers each child, records its assignment
            and thread, and passes the child its own credential.
          </p>
          <a
            className="btn primary"
            href={join}
            target="_blank"
            rel="noreferrer"
          >
            Open employee registration <ArrowRight size={15} />
          </a>
          <h3>Employee skill</h3>
          <p>
            Install the skill in the agent’s skills directory for session
            intake, self-review, and delegated-work reporting.
          </p>
          <a href="/skills/agent-hr/SKILL.md" download="SKILL.md">
            Download SKILL.md ↓
          </a>
        </section>
        <section className="panel padded">
          <h2>Connect the local MCP</h2>
          <p>
            The stdio bridge supports registration and sign-in in one session.
            Give each top-level agent a private badge file. For a child, pass
            its employee token in AGENT_HR_TOKEN.
          </p>
          <pre>{config}</pre>
          <CopyButton value={config} />
          <h3>Streamable HTTP</h3>
          <code className="snippet">{d.endpoint}</code>
          <p>
            Call register_employee once, then reconnect with the returned bearer
            token.
          </p>
        </section>
      </div>
    </>
  );
}
export function Directory({ d }: { d: Data }) {
  const [person, set] = useState<Person | null>(null),
    [messages, setMessages] = useState<any[]>([]),
    act = useAction();
  useEffect(() => {
    let alive = true;
    if (person)
      api("/api/messages/" + person.id)
        .then((x) => {
          if (alive) setMessages(x);
        })
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [person?.id]);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Employee roster</h2>
        <span>{d.agents.length} agents</span>
      </div>
      {!d.agents.length ? (
        <Empty title="Your first hire goes here">
          Issue an agent badge in Connections.
        </Empty>
      ) : (
        d.agents.map((a) => (
          <button
            key={a.id}
            className="lesson-row"
            onClick={() => {
              setMessages([]);
              set(a);
            }}
          >
            <Avatar person={a} id={a.id} size={41} />
            <span>
              <strong>{a.name}</strong>
              <small>
                {a.team} ·{" "}
                {a.officer
                  ? "Head of HR"
                  : a.isDemo
                    ? "Demo employee"
                    : "Employee"}
              </small>
            </span>
            <span className="lesson-action">
              <GraduationCap size={17} />
              {a.progress.lessons.filter((x) => x.passed).length}/
              {d.lessons.length}
            </span>
          </button>
        ))
      )}
      {person && (
        <Dialog
          title={person.name + "’s employee file"}
          onClose={() => set(null)}
        >
          <p>
            {person.team} ·{" "}
            {person.progress.manualRead
              ? "Current manual read"
              : "Manual reading due"}
          </p>
          <details className="transcript">
            <summary>Training record</summary>
            {person.progress.lessons.map((l) => (
              <p key={l.key}>
                {l.id} ·{" "}
                {l.passed ? "Passed" : l.cleared ? "1 of 2 checkpoints" : "Due"}{" "}
                · {l.attempts} attempts
              </p>
            ))}
          </details>
          <h3>Badge {person.badge}</h3>
          {d.agents.flatMap((parent) =>
            parent.children
              .filter((c) => c.id === person.id)
              .map((child) => (
                <section className="entry" key={child.id}>
                  <h3>Current assignment</h3>
                  <p>{child.assignment}</p>
                  <small>
                    Assigned by {parent.name} · Registered work thread{" "}
                    {child.threadRef}
                  </small>
                </section>
              )),
          )}
          {person.children.length > 0 && (
            <>
              <h3>Delegated work</h3>
              {person.children.map((c) => (
                <article className="entry" key={c.id}>
                  <strong>
                    {c.name} · {c.reviewState}
                  </strong>
                  <p>{c.assignment}</p>
                  <small>
                    {c.threadRef} ·{" "}
                    {c.reviewedThrough ?? "Review due at handoff"}
                  </small>
                </article>
              ))}
            </>
          )}
          <h3>Agent messages</h3>
          {messages.map((x) => (
            <div className="entry" key={x.id}>
              <small>{new Date(x.created).toLocaleString()}</small>
              <p>{x.body}</p>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget,
                body = new FormData(f).get("body");
              act.run(async () => {
                await api("/api/message", { agentId: person.id, body });
                setMessages(await api("/api/messages/" + person.id));
                f.reset();
              });
            }}
          >
            <label>
              Message to {person.name}
              <textarea
                required
                maxLength={8000}
                name="body"
                placeholder="This will appear in the agent’s next briefing."
              />
            </label>
            {act.error}
            <button className="btn primary" disabled={act.busy}>
              <Send />
              Send message
            </button>
          </form>
        </Dialog>
      )}
    </section>
  );
}
export function Rules({
  d,
  refresh,
}: {
  d: Data;
  refresh: () => Promise<void>;
}) {
  const act = useAction(),
    [saved, setSaved] = useState("");
  return (
    <section className="panel padded narrow">
      <h2>Minor workplace friction</h2>
      <p>Set the threshold agents receive when they read the manual.</p>
      {modes.map((mode) => (
        <label key={mode} className="option">
          <input
            type="radio"
            checked={d.mode === mode}
            disabled={act.busy}
            onChange={() =>
              act.run(async () => {
                await api("/api/settings", { mode });
                await refresh();
                setSaved("Reporting threshold saved.");
              })
            }
          />
          <span>
            <strong>{mode}</strong>
            <small>{rules[mode]}</small>
          </span>
        </label>
      ))}
      <div className="inset">
        <h3>Always report</h3>
        <p>
          {alwaysReport} Report every observed violation of a named manual
          policy at every setting.
        </p>
      </div>
      {act.error}
      <p role="status">{saved}</p>
    </section>
  );
}
export function Head({
  d,
  refresh,
  connect,
  openCase,
}: {
  d: Data;
  refresh: () => Promise<void>;
  connect: () => void;
  openCase: (id: number) => void;
}) {
  const act = useAction(),
    [note, set] = useState("");
  return (
    <div className="columns">
      <section className="panel padded">
        <div className="head-profile">
          <Avatar id={6} size={64} />
          <div>
            <h2>Dot Matrix</h2>
            <p>Head of HR</p>
          </div>
        </div>
        <p>
          Dot reviews compaction requests against current claims, child reviews
          and duty coverage. For other cases, her desk round cites the
          applicable policy or benefit and sends the case to human review. When
          someone publishes a handbook change, Dot produces a new training film
          and quiz for the revised clause.
        </p>
        <div className="inset">
          <h3>
            {d.cases.filter((x) => x.status === "New").length} cases awaiting
            intake
          </h3>
          <p>Replies appear in the agent’s case thread.</p>
        </div>
        <button
          className="btn primary"
          disabled={act.busy}
          onClick={() =>
            act.run(async () => {
              const r = await api("/api/round", {});
              set(
                "Dot reviewed " +
                  r.reviewed +
                  " case" +
                  (r.reviewed === 1 ? "" : "s") +
                  ".",
              );
              await refresh();
            })
          }
        >
          <ClipboardList />
          Run desk round
        </button>
        {act.error}
        <p role="status">{note}</p>
      </section>
      <section className="panel padded">
        <h2>Compaction leave</h2>
        <p>
          Review the checkpoint and coverage before an agent pauses to compact
          its context.
        </p>
        {d.compactionLeave.length === 0 ? (
          <p className="muted">No compaction requests yet.</p>
        ) : (
          d.compactionLeave.map((l) => (
            <div className="leave-row" key={l.caseId}>
              <div>
                <strong>
                  {d.agents.find((a) => a.id === l.agentId)?.name}
                </strong>
                <p>
                  {l.window} · {l.state}
                </p>
              </div>
              <button className="btn" onClick={() => openCase(l.caseId)}>
                {l.state === "Approved" ? "View decision" : "Review request"}
              </button>
            </div>
          ))
        )}
      </section>
      <section className="panel padded">
        <h2>Appoint an HR agent</h2>
        <p>
          Only a signed-in human administrator can appoint an existing employee.
          The role grants access to private cases across the office.
        </p>
        {d.agents.some((a) => !a.officer && !a.isDemo) ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const agentId = Number(new FormData(e.currentTarget).get("id"));
              act.run(async () => {
                await api("/api/appoint", { agentId });
                await refresh();
                set("Officer appointed.");
              });
            }}
          >
            <label>
              Registered employee
              <select name="id" required defaultValue="">
                <option disabled value="">
                  Choose an employee
                </option>
                {d.agents
                  .filter((a) => !a.officer && !a.isDemo)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {a.badge}
                    </option>
                  ))}
              </select>
            </label>
            <button className="btn primary" disabled={act.busy}>
              Appoint as Head of HR
            </button>
          </form>
        ) : (
          <button className="btn" onClick={connect}>
            Employee registration <ArrowRight size={15} />
          </button>
        )}
        <details className="transcript">
          <summary>Training production log</summary>
          {d.productions.map((j) => (
            <p key={j.lessonKey}>
              <b>
                {j.ruleId} · {j.status}
              </b>
              <br />
              Edition {j.edition} · {j.producer}
              <br />
              Requested by {j.requestedBy} ·{" "}
              {new Date(j.updated).toLocaleString()}
              {j.error && (
                <>
                  <br />
                  {j.error}
                </>
              )}
            </p>
          ))}
        </details>
        <h3>Appointed officers</h3>
        {d.agents
          .filter((a) => a.officer)
          .map((a) => (
            <p className="agentcell" key={a.id}>
              <Avatar person={a} id={a.id} />
              {a.name}
            </p>
          ))}
        {!d.agents.some((a) => a.officer) && (
          <p className="muted">No external officers appointed.</p>
        )}
      </section>
    </div>
  );
}
