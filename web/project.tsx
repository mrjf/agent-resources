import { publicDemo, sitePath } from "./site";
import { useEffect, useState } from "react";
import { Copy, Check, Download, ArrowUpRight } from "lucide-react";
import { api, useAction, type Data } from "./ui";
import { evidence } from "../src/evidence";
import type { packetMeta, Trace } from "../src/trace";
export function ProjectSetup({ prompt }: { prompt: string }) {
  const [label, setLabel] = useState("Copy setup prompt");
  return (
    <section className="panel padded project-setup">
      <div>
        <h2>Set up a project</h2>
        <p>
          Paste this into an agent working in the project. It will connect its
          own HR desk, investigate past failures, and bring you a manual to
          approve.
        </p>
      </div>
      <div className="setup-command">
        <code>{prompt}</code>
        <button
          className="btn primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt);
              setLabel("Copied");
            } catch {
              setLabel("Select and copy the prompt above");
            }
          }}
        >
          {label === "Copied" ? <Check size={16} /> : <Copy size={16} />}
          <span aria-live="polite">{label}</span>
        </button>
      </div>
    </section>
  );
}
export function ProjectReview({
  d,
  refresh,
}: {
  d: Data;
  refresh: () => Promise<void>;
}) {
  const draft = d.projectDraft,
    action = useAction(),
    [feedback, set] = useState(""),
    [returning, setReturning] = useState(false);
  if (!draft)
    return d.projectName ? (
      <section className="panel padded">
        <h2>Project manual</h2>
        <p>
          Waiting for the first draft from the project agent. Its investigation
          and submission instructions are in <code>.agentday/SETUP.md</code>.
        </p>
      </section>
    ) : null;
  const decide = (decision: "approve" | "return") =>
    action.run(async () => {
      await api("/api/project/review", { id: draft.id, decision, feedback });
      set("");
      setReturning(false);
      await refresh();
    });
  return (
    <section className="panel padded project-review">
      <header>
        <div>
          <h2>{draft.body.project} operating manual</h2>
          <p>
            Draft {draft.id} from {draft.author} · {draft.body.clauses.length}{" "}
            proposed {draft.body.clauses.length === 1 ? "clause" : "clauses"}
          </p>
        </div>
        <strong>{draft.state}</strong>
      </header>
      {draft.body.monitoring && (
        <article>
          <h3>Monitoring plan</h3>
          <dl>
            <dt>Filing threshold</dt>
            <dd>
              {draft.body.monitoring.mode} · {draft.body.monitoring.rationale}
            </dd>
            <dt>Review cadence</dt>
            <dd>{draft.body.monitoring.cadence}</dd>
            <dt>Accountable reviewer</dt>
            <dd>{draft.body.monitoring.reviewer}</dd>
            <dt>Follow-up</dt>
            <dd>{draft.body.monitoring.followUp}</dd>
          </dl>
        </article>
      )}
      {draft.body.clauses.map((c) => (
        <article key={c.id}>
          <h3>
            {c.id} · {c.title}
          </h3>
          <p>{c.rule}</p>
          <dl>
            <dt>Report when</dt>
            <dd>{c.trigger}</dd>
            <dt>Reviewer</dt>
            <dd>{c.owner}</dd>
            <dt>Next action</dt>
            <dd>{c.response}</dd>
          </dl>
          <details>
            <summary>Evidence, reasoning and training example</summary>
            <p>
              <b>{c.basis}</b> · {c.finding}
            </p>
            <p>{c.cause}</p>
            <ul>
              {c.sources.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
            </ul>
            <p>
              <b>{evidence[c.comparison].title}</b> · {c.relevance}{" "}
              {evidence[c.comparison].url && (
                <a
                  href={evidence[c.comparison].url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Read source
                </a>
              )}
            </p>
            <p>
              <b>Training scenario</b> · {c.scenario}
            </p>
            <p>{c.action}</p>
          </details>
        </article>
      ))}
      {draft.feedback && (
        <p>
          <strong>Reviewer feedback</strong> · {draft.feedback}
        </p>
      )}
      {draft.state === "Awaiting approval" && (
        <div>
          {returning ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                decide("return");
              }}
            >
              <label>
                What needs more evidence or different wording?
                <textarea
                  required
                  maxLength={1600}
                  value={feedback}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
              <div className="actions">
                <button className="btn primary" disabled={action.busy}>
                  Send feedback
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setReturning(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="actions">
              <button
                className="btn primary"
                disabled={action.busy}
                onClick={() => decide("approve")}
              >
                Approve and publish
              </button>
              <button
                className="btn"
                disabled={action.busy}
                onClick={() => setReturning(true)}
              >
                Request changes
              </button>
            </div>
          )}
          {action.error}
        </div>
      )}
    </section>
  );
}
export function CaseEvidence({
  id,
  meta,
  extra,
}: {
  id: number;
  meta: ReturnType<typeof packetMeta>;
  extra: NonNullable<ReturnType<typeof packetMeta>>[];
}) {
  const [digest, select] = useState("");
  const current = extra.find((x) => x.sha256 === digest) ?? meta;
  const [events, setEvents] = useState<Trace["events"]>([]),
    [open, setOpen] = useState(false),
    load = useAction();
  useEffect(() => {
    setEvents([]);
    setOpen(false);
  }, [id, current?.sha256]);
  const next = () =>
    load.run(async () => {
      const data = await api(
        "/api/cases/" +
          id +
          "/trace?offset=" +
          events.length +
          "&digest=" +
          encodeURIComponent(digest),
      );
      setEvents((previous) => [...previous, ...data.events]);
    });
  const exhibit = current?.exhibit;
  const exhibitBase = exhibit && sitePath("/exhibits/" + exhibit.slug);
  const revision = exhibit ? "?v=" + exhibit.fingerprint.slice(0, 12) : "";
  return (
    <section className="inset case-evidence">
      <h3>Case evidence</h3>
      {extra.length > 0 && (
        <label>
          Trace attachment
          <select value={digest} onChange={(e) => select(e.target.value)}>
            <option value="">Initial report</option>
            {extra.map((x, i) => (
              <option key={x.sha256} value={x.sha256}>
                Follow-up {i + 1} · {x.thread}
              </option>
            ))}
          </select>
        </label>
      )}
      {exhibit && exhibitBase && (
        <figure className="case-exhibit">
          <a
            className="exhibit-preview"
            href={exhibitBase + ".pdf" + revision}
            target="_blank"
            rel="noreferrer"
            aria-label={"Open exhibit: " + exhibit.title}
          >
            <img
              src={exhibitBase + ".png" + revision}
              width="864"
              height="684"
              alt={"Document preview of " + exhibit.title}
              loading="lazy"
            />
          </a>
          <figcaption>
            <span className="exhibit-format">PDF exhibit · 1 page</span>
            <strong>{exhibit.title}</strong>
            <p>{exhibit.caption}</p>
            <div className="exhibit-links">
              <a
                href={exhibitBase + ".pdf" + revision}
                target="_blank"
                rel="noreferrer"
              >
                Open exhibit <ArrowUpRight size={14} />
              </a>
              <a
                href={exhibitBase + ".pdf" + revision}
                download={exhibit.slug + ".pdf"}
              >
                Download PDF <Download size={14} />
              </a>
            </div>
          </figcaption>
        </figure>
      )}
      <p>
        {current
          ? current.coverage +
            " · " +
            current.count +
            (current.count === 1 ? " visible event" : " visible events")
          : "This case predates trace capture or has no attachment."}
      </p>
      {current && (
        <>
          <p>
            {current.source} · {current.thread}
          </p>
          {current.eventRef && <p>Incident reference · {current.eventRef}</p>}
          {current.gap && <p>{current.gap}</p>}
          {current.owner && (
            <p>
              <b>{current.owner}</b> · {current.response}
            </p>
          )}
        </>
      )}
      <div className="actions">
        {!!current?.count && (
          <button
            className="btn small"
            disabled={load.busy}
            onClick={() => {
              setOpen(!open);
              if (!open && !events.length) next();
            }}
          >
            {open ? "Hide trace" : "Inspect trace"}
          </button>
        )}
        <a
          className="btn small"
          href={
            publicDemo ? "#download-packet" : "/api/cases/" + id + "/packet"
          }
          download
          onClick={
            publicDemo
              ? (e) => {
                  e.preventDefault();
                  load.run(async () => {
                    const packet = await api("/api/cases/" + id + "/packet");
                    const url = URL.createObjectURL(
                      new Blob([JSON.stringify(packet, null, 2)], {
                        type: "application/json",
                      }),
                    );
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = "agentday-case-" + id + ".json";
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  });
                }
              : undefined
          }
        >
          <Download size={15} /> Download case packet
        </a>
      </div>
      {open && (
        <>
          <ol className="trace-events">
            {events.map((e, i) => (
              <li key={i}>
                <strong>
                  {e.kind}
                  {e.tool ? " · " + e.tool : ""}
                </strong>
                <small>
                  {[e.at, e.callId || e.id].filter(Boolean).join(" · ")}
                </small>
                <pre>{e.text}</pre>
                {e.attachments?.map((a, n) =>
                  /^data:image\/(png|jpeg|webp);base64,/.test(a.reference) ? (
                    <img
                      key={n}
                      src={a.reference}
                      alt={a.name || "Attached trace image"}
                      style={{ maxWidth: "100%", maxHeight: 240 }}
                    />
                  ) : (
                    <small key={n}>
                      {a.name || a.type} ·{" "}
                      {a.reference.startsWith("data:")
                        ? "Included in case packet"
                        : a.reference}
                    </small>
                  ),
                )}
              </li>
            ))}
          </ol>
          {events.length < (current?.count || 0) && (
            <button className="btn small" disabled={load.busy} onClick={next}>
              Load next events
            </button>
          )}
          {load.error}
        </>
      )}
    </section>
  );
}
