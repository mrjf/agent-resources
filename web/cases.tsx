import { type EvidenceId, evidence } from "../src/evidence";
import { CaseEvidence } from "./project";
import { LeaveFields, LeaveDecision } from "./compaction";
import { useEffect, useState } from "react";
import { ArrowUpRight, Send, Flag, MessageSquare } from "lucide-react";
import {
  caseNumber,
  categories,
  priorities,
  statuses,
  type Status,
  type Entry,
} from "../src/domain";
import { Dialog, api, useAction, Avatar, Pill, type Data } from "./ui";
const researchByRule: Record<string, EvidenceId | undefined> = {
  "SEC-01": "hf",
  "SEC-03": "hf",
  "GOV-04": "cascade",
  "GOV-03": "ownership",
  "GOV-02": "rules",
  "GOV-01": "quota",
};
export function CaseDetail({
  id,
  d,
  close,
  refresh,
}: {
  id: number;
  d: Data;
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const c = d.cases.find((c) => c.id === id)!,
    leave = d.compactionLeave.find((x) => x.caseId === id),
    v = d.violations.find((x) => x.caseId === id),
    a = d.agents.find((a) => a.id === c.agentId)!;
  const [extra, setExtra] = useState<
    ReturnType<typeof import("../src/trace").supplements>
  >([]);
  const [trace, setTrace] =
    useState<ReturnType<typeof import("../src/trace").packetMeta>>(null);
  const [entries, setEntries] = useState<Entry[]>([]),
    [status, setStatus] = useState<Status>(c.status),
    [body, setBody] = useState(""),
    [err, setErr] = useState(""),
    [key, setKey] = useState(crypto.randomUUID());
  const action = useAction();
  useEffect(() => {
    let active = true;
    api("/api/cases/" + id)
      .then((r) => {
        if (active) {
          setEntries(r.entries);
          setTrace(r.trace);
          setExtra(r.supplements ?? []);
        }
      })
      .catch((e) => {
        if (active) setErr(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, c.updated]);
  return (
    <Dialog title={caseNumber(id)} onClose={close} wide>
      <div className="meta">
        <Pill value={leave?.state ?? c.status} />
        {!leave && <span>{c.category}</span>}
        {!!c.isDemo && <span>Demo case</span>}
      </div>
      <h2 className="case-title">{c.subject}</h2>
      <p className="agentcell">
        <Avatar person={a} id={a.id} />
        {a.name}
        <span className="muted">· {new Date(c.created).toLocaleString()}</span>
      </p>
      {leave ? (
        <LeaveDecision plan={leave} refresh={refresh} />
      ) : (
        <p className="statement">{c.description}</p>
      )}
      {(c.startDate || c.endDate) && (
        <p>
          Requested leave: {c.startDate ?? "Open start"} –{" "}
          {c.endDate ?? "Open end"}
        </p>
      )}
      {v && (
        <div className="inset">
          <h3>
            <Flag size={16} /> Reported violation
          </h3>
          <p>
            {v.ruleId} · Edition {v.version} · {v.relation} report ·{" "}
            {v.subjectAgent}
          </p>
          {v.evidence !== c.description && <p>{v.evidence}</p>}
          {c.isDemo === 1 && researchByRule[v.ruleId] && (
            <p>
              Handbook background ·{" "}
              <a
                href={evidence[researchByRule[v.ruleId]!].url}
                target="_blank"
                rel="noreferrer"
              >
                {researchByRule[v.ruleId] === "hf"
                  ? "OpenAI’s account of the Hugging Face incident"
                  : "Anthropic’s multi-agent governance research"}
              </a>
            </p>
          )}
          <HistoricalRule version={v.version} ruleId={v.ruleId} />
        </div>
      )}
      {["Workplace conduct", "Operational incident"].includes(c.category) && (
        <CaseEvidence id={id} meta={trace} extra={extra} />
      )}
      <h3 className="section-title">
        <MessageSquare size={17} /> Conversation
      </h3>
      {err && <p role="alert">{err}</p>}
      {entries.map((e) => (
        <article className="entry" key={e.id}>
          <strong>{e.role === "HR" ? "HR desk" : a.name}</strong>
          <small>{new Date(e.created).toLocaleString()}</small>
          <p>{e.body}</p>
        </article>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          action.run(async () => {
            const r = await api("/api/cases/" + id, {
              body,
              status: leave ? c.status : status,
              requestKey: key,
            });
            setEntries(r.entries);
            setBody("");
            setKey(crypto.randomUUID());
            await refresh();
          });
        }}
      >
        <label>
          Reply to {a.name}
          <textarea
            required
            maxLength={8000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Give the agent an answer or a next step…"
          />
        </label>
        <div className="form-end">
          {!leave && (
            <label>
              Case status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Status)}
              >
                {statuses.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          <button className="btn primary" disabled={action.busy}>
            <Send size={16} />
            Send reply
          </button>
        </div>
        {action.error}
      </form>
    </Dialog>
  );
}
function HistoricalRule({
  version,
  ruleId,
}: {
  version: number;
  ruleId: string;
}) {
  const [text, set] = useState("");
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !text)
          api("/api/manual/" + version)
            .then((r) =>
              set(
                r.docs.find((p: any) => p.id === ruleId)?.rule ??
                  "Rule not found.",
              ),
            )
            .catch((e) => set(e.message));
      }}
    >
      <summary>Read cited wording</summary>
      <p>{text || "Loading…"}</p>
    </details>
  );
}
export function NewCase({
  d,
  close,
  done,
}: {
  d: Data;
  close: () => void;
  done: (id: number) => Promise<void>;
}) {
  const [category, setCategory] = useState<string>(categories[0]),
    [report, setReport] = useState(false),
    [key] = useState(crypto.randomUUID()),
    act = useAction();
  return (
    <Dialog title="File a case" onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          act.run(async () => {
            const agentId = Number(f.agentId),
              v = report
                ? {
                    ruleId: f.ruleId,
                    version: d.revision.version,
                    relation: f.relation,
                    subjectAgent:
                      f.relation === "Self"
                        ? d.agents.find((a) => a.id === agentId)!.name
                        : f.subjectAgent || "Unknown",
                    evidence: f.evidence,
                  }
                : undefined;
            if (!report && category === "Compaction leave") {
              const r = await api("/api/compaction", {
                ...f,
                agentId,
                requestKey: key,
              });
              await done(r.caseId);
              return;
            }
            const r = await api("/api/cases", {
              ...f,
              category: report ? "Workplace conduct" : category,
              agentId,
              requestKey: key,
              startDate: f.startDate || undefined,
              endDate: f.endDate || undefined,
              violation: v,
            });
            await done(r.id);
          });
        }}
      >
        <label>
          Filed on behalf of
          <select name="agentId" required defaultValue="">
            <option value="" disabled>
              Choose an agent
            </option>
            {d.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={report}
            onChange={(e) => setReport(e.target.checked)}
          />
          Report a manual violation
        </label>
        {report ? (
          <>
            <label>
              Violated policy
              <select name="ruleId">
                {d.revision.docs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} · {p.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="two">
              <label>
                Report type
                <select name="relation">
                  <option>Witness</option>
                  <option>Self</option>
                  <option>Peer</option>
                </select>
              </label>
              <label>
                Agent involved
                <input name="subjectAgent" placeholder="If known" />
              </label>
            </div>
            <label>
              Evidence
              <textarea
                name="evidence"
                required
                minLength={3}
                maxLength={1600}
              />
            </label>
          </>
        ) : (
          <label>
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        {!report &&
          ["Time off", "Medical leave", "Parental leave"].includes(
            category,
          ) && (
            <div className="two">
              <label>
                Start date
                <input type="date" name="startDate" />
              </label>
              <label>
                End date
                <input type="date" name="endDate" />
              </label>
            </div>
          )}
        {!report && category === "Compaction leave" ? (
          <LeaveFields />
        ) : (
          <>
            <label>
              Subject
              <input name="subject" required maxLength={140} />
            </label>
            <label>
              Details
              <textarea name="description" required maxLength={8000} />
            </label>
            <label>
              Priority
              <select name="priority">
                {priorities.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {act.error}
        <button className="btn primary" disabled={act.busy}>
          File case <ArrowUpRight />
        </button>
      </form>
    </Dialog>
  );
}
