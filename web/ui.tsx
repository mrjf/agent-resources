import { publicDemo, sitePath } from "./site";
import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Inbox,
  HeartPulse,
  ClipboardList,
  Flag,
  CalendarDays,
  Coins,
  Milestone,
  Gift,
  Layers,
  MessageCircle,
  Users,
  Copy,
  Check,
  ChevronRight,
} from "lucide-react";
import { caseNumber, type Agent, type Case, type Mode } from "../src/domain";
import type { Revision, Violation, Lesson } from "../src/manual";
export type Progress = {
  manualRead: boolean;
  version: number;
  lessons: {
    id: string;
    key: string;
    passed: boolean;
    cleared: number;
    attempts: number;
  }[];
};
import type { ChildRecord } from "../src/enrollment";
export type Person = Agent & {
  progress: Progress;
  officer: boolean;
  badge: string;
  children: ChildRecord[];
};
export type Film = Pick<
  Lesson,
  | "id"
  | "ruleId"
  | "key"
  | "title"
  | "section"
  | "assignment"
  | "owner"
  | "channel"
> & { filmStatus: string };
export type Data = {
  setupPrompt: string;
  projectName: string | null;
  projectDraft: ReturnType<typeof import("../src/project-manual").projectDraft>;
  projectBasics: ReturnType<
    typeof import("../src/project-manual").approvedBasics
  >;
  performanceFindings: import("../src/performance-model").Finding[];
  improvementPlans: import("../src/performance-model").ImprovementPlan[];
  compactionLeave: import("../src/compaction").LeaveReview[];
  cases: Case[];
  agents: Person[];
  mode: Mode;
  demo: boolean;
  endpoint: string;
  bridge: string;
  productions: {
    lessonKey: string;
    ruleId: string;
    edition: number;
    status: string;
    producer: string;
    requestedBy: string;
    updated: string;
    error: string | null;
  }[];
  violations: Violation[];
  revision: Revision;
  history: Omit<Revision, "docs">[];
  lessons: Film[];
  duty: string | null;
};
export const categoryIcon = {
  "Time off": CalendarDays,
  "Compaction leave": Layers,
  "Parental leave": Users,
  "Medical leave": HeartPulse,
  "Workplace conduct": Flag,
  Compensation: Coins,
  "Career growth": Milestone,
  Benefits: Gift,
  Workload: Layers,
  "General inquiry": MessageCircle,
  "Operational incident": ClipboardList,
};
export async function api<T = any>(
  path: string,
  data?: unknown,
  token?: string,
): Promise<T> {
  if (publicDemo)
    return (await (await import("./sample-office")).sampleApi(path, data)) as T;
  const res = await fetch(path, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      ...(data === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const r = await res.json();
  if (!res.ok) throw Error(r.error ?? "Request failed.");
  return r;
}
export function age(s: string) {
  const min = Math.max(0, Math.floor((Date.now() - Date.parse(s)) / 60000));
  if (min < 1) return "Just now";
  if (min < 60) return min + "m ago";
  if (min < 1440) return Math.floor(min / 60) + "h ago";
  return new Date(s).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
const brands: Record<string, string> = {
  Fable: "claude.svg",
  Neon: "gemini.png",
  Opus: "claude.svg",
  Sonnet: "claude.svg",
  Haiku: "claude.svg",
  Astra: "openai.svg",
  Luna: "openai.svg",
  DeepSeek: "deepseek.ico",
  Qwen: "qwen.ico",
  Muse: "muse.svg",
  Instinct: "instinct.png",
  GrokBot: "grok.svg",
  Copilot: "copilot.ico",
  Perplexity: "perplexity.svg",
  ChatGPT: "chatgpt.svg",
};
export function Avatar({
  id = 0,
  size = 28,
  person,
}: {
  id?: number;
  size?: number;
  person?: Agent;
}) {
  const brand = person?.isDemo && brands[person.name];
  if (brand)
    return (
      <img
        className="brand-avatar"
        width={size}
        height={size}
        src={sitePath("/brands/" + brand)}
        alt=""
      />
    );
  const palette = [
    ["#d3e3bf", "#466341"],
    ["#e9d9b7", "#715934"],
    ["#dcd4ea", "#64547e"],
    ["#f2cebe", "#884f44"],
    ["#c9dfdd", "#486f6a"],
    ["#cddbeb", "#506780"],
  ];
  const [bg, fg] = palette[Math.abs(id) % palette.length],
    k = id % 3;
  return (
    <svg
      className="avatar"
      role="img"
      aria-label="Agent avatar"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
    >
      <rect width="24" height="24" fill={bg} />
      <g fill={fg}>
        <path
          d={
            k === 1
              ? "M6 4h2v3H6zm10 0h2v3h-2z"
              : k === 2
                ? "M11 3h2v5h-2zM9 2h6v2H9z"
                : "M5 5h3v4H5zm11 0h3v4h-3z"
          }
        />
        <path d="M6 7h12v2h2v8h-2v2H6v-2H4V9h2zM2 11h2v4H2zm18 0h2v4h-2zM8 19h8v2H8z" />
      </g>
      <path d="M7 10h3v3H7zm7 0h3v3h-3zM9 15h6v1H9z" fill={bg} />
    </svg>
  );
}
export function Pill({ value }: { value: string }) {
  return (
    <span className={"pill " + value.toLowerCase().replaceAll(" ", "-")}>
      <i />
      {value}
    </span>
  );
}
export function Dialog({
  title,
  onClose,
  children,
  wide = false,
  workspace = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  workspace?: boolean;
}) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = r.current!,
      active = document.activeElement as HTMLElement;
    d.showModal();
    return () => {
      d.close();
      active?.focus();
    };
  }, []);
  return (
    <dialog
      className={workspace ? "lesson-screen" : wide ? "wide" : ""}
      ref={r}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === r.current) {
          const b = r.current.getBoundingClientRect();
          if (
            e.clientX < b.left ||
            e.clientX > b.right ||
            e.clientY < b.top ||
            e.clientY > b.bottom
          )
            onClose();
        }
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          className="icon-btn"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X />
        </button>
      </header>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
export function CopyButton({ value }: { value: string }) {
  const [copied, set] = useState(false);
  return (
    <button
      className="btn small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set(true);
          setTimeout(() => set(false), 1800);
        } catch {
          set(false);
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <Inbox size={26} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function CaseRows({
  rows,
  d,
  open,
}: {
  rows: Case[];
  d: Data;
  open: (id: number) => void;
}) {
  return !rows.length ? (
    <Empty title="The tray is clear">
      Cases matching this view will appear here.
    </Empty>
  ) : (
    <div className="table-scroll">
      <table className="case-table">
        <thead>
          <tr>
            <th>Case</th>
            <th>Filed by</th>
            <th>Priority</th>
            <th>Status</th>
            <th className="time-col">Received</th>
            <th aria-label="Open case" />
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => {
            const a = d.agents.find((x) => x.id === c.agentId),
              Icon = categoryIcon[c.category];
            return (
              <tr key={c.id} onClick={() => open(c.id)}>
                <td>
                  <div className="subject">
                    <span
                      className={
                        "type-icon t" +
                        Object.keys(categoryIcon).indexOf(c.category)
                      }
                    >
                      <Icon size={18} />
                    </span>
                    <div>
                      <button
                        className="subject-link"
                        onClick={(e) => {
                          e.stopPropagation();
                          open(c.id);
                        }}
                      >
                        {c.subject}
                      </button>
                      <small>
                        {caseNumber(c.id)} <b>·</b> {c.category}
                        {c.priority !== "Normal" && (
                          <em className="mobile-priority">
                            {" "}
                            · {c.priority} priority
                          </em>
                        )}
                      </small>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="agentcell">
                    <Avatar person={a} id={c.agentId} size={23} />
                    {a?.name}
                  </span>
                </td>
                <td>
                  <span className={"priority " + c.priority.toLowerCase()}>
                    <span className="bars">
                      <i />
                      <i />
                      <i />
                    </span>
                    {c.priority}
                  </span>
                </td>
                <td>
                  <Pill value={c.status} />
                </td>
                <td className="time-col muted">{age(c.created)}</td>
                <td>
                  <ChevronRight className="rowarrow" size={15} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const lock = useRef(false);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    run,
    busy,
    err,
    error: err ? (
      <p role="alert" className="error">
        {err}
      </p>
    ) : null,
  };
}
