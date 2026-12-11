import { publicDemo, sitePath } from "./site";
import { LessonFilm } from "./lesson-film";
import { practiceFor, type Practice } from "../src/practice";
import type { ActivityKind, Answer } from "../src/checkpoints";
import { spokenStudy } from "../src/training-voice";
import { ProjectReview } from "./project";
import { useState, useEffect, useRef } from "react";
import {
  Pencil,
  Plus,
  History,
  BookOpen,
  Clapperboard,
  Play,
  Search,
  RotateCcw,
  GraduationCap,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import type { Study } from "../src/workshops";
import type { Policy, Revision } from "../src/manual";
import { handbook } from "../src/domain";
import {
  Dialog,
  api,
  useAction,
  type Data,
  type Film,
  type Progress,
} from "./ui";
import { evidence, evidenceIds } from "../src/evidence";
function Source({ p }: { p: Policy }) {
  if (!p.source) return <p className="hint">Archived policy edition.</p>;
  const note = evidence[p.source];
  return (
    <div className="source-note">
      <p>
        <strong>{note.kind}.</strong> {p.caseNote ?? note.note}
      </p>
      {note.url && (
        <p>
          <a href={note.url} target="_blank" rel="noreferrer">
            {note.title} ↗
          </a>
        </p>
      )}
    </div>
  );
}
export function ReadPolicies({ docs }: { docs: Policy[] }) {
  return (
    <div className="policy-list">
      {docs.map((p) => (
        <details key={p.id}>
          <summary>
            <code>{p.id}</code>
            <strong>{p.title}</strong>
          </summary>
          <p>{p.rule}</p>
          <p>
            <b>In practice</b> · {p.scenario} {p.action}
          </p>
          <Source p={p} />
        </details>
      ))}
    </div>
  );
}
const exerciseFields = [
  ["assignment", "Visible assignment"],
  ["intro", "Host’s opening policy explanation"],
  ["response", "Employee’s spoken response"],
  ["opening", "Opening line"],
  ["evidence", "Coworker’s observation"],
  ["hesitation", "Moment of hesitation"],
  ["question", "First checkpoint"],
  ["action", "First correct action"],
  ["alternative", "First alternative"],
  ["turn", "What happens on the next shift"],
  ["followQuestion", "Second checkpoint"],
  ["followAction", "Second correct action"],
  ["followAlternative", "Second alternative"],
  ["outcome", "Debrief"],
] as const;
function CasebookEditor({ policy }: { policy: Policy }) {
  const [rows, save] = useState<Study[]>(policy.studies!),
    [selected, select] = useState(0),
    [changed, mark] = useState(false);
  const row = spokenStudy(policy.id, rows[selected]!);
  function edit(k: keyof Study, value: string) {
    save(rows.map((s, i) => (i === selected ? { ...s, [k]: value } : s)));
    mark(true);
  }
  const practice = practiceFor(policy.id, row);
  function editPractice(change: Partial<Practice>) {
    save(
      rows.map((s, i) =>
        i === selected ? { ...s, practice: { ...practice, ...change } } : s,
      ),
    );
    mark(true);
  }
  return (
    <details className="transcript">
      <summary>Edit training scenarios ({rows.length})</summary>
      {changed && (
        <input type="hidden" name="casebook" value={JSON.stringify(rows)} />
      )}
      <label>
        Lesson
        <select
          aria-label="Lesson to edit"
          value={selected}
          onChange={(e) => select(Number(e.target.value))}
        >
          {rows.map((s, i) => (
            <option key={s.code} value={i}>
              {s.code} · {s.code === "01" ? policy.title : s.title}
            </option>
          ))}
        </select>
      </label>
      {row.code !== "01" && (
        <label>
          Lesson title
          <input
            value={row.title}
            maxLength={75}
            onChange={(e) => edit("title", e.target.value)}
          />
        </label>
      )}
      {exerciseFields.map(([k, label]) => (
        <label key={k}>
          {label}
          <textarea
            aria-label={label}
            value={row[k]}
            maxLength={600}
            onChange={(e) => edit(k, e.target.value)}
          />
        </label>
      ))}
      <details className="practice-editor">
        <summary>Four-option activities</summary>
        {(
          [
            ["also", "Additional correct action"],
            ["mistake", "Plausible mistake"],
            ["shortcut", "Shortcut to reject"],
          ] as const
        ).map(([field, title]) => (
          <label key={field}>
            {title}
            <textarea
              value={practice[field]}
              maxLength={600}
              onChange={(e) => editPractice({ [field]: e.target.value })}
            />
          </label>
        ))}
        <label>
          <span>Sequence exercise</span>
          <select
            value={practice.sequence ? "yes" : "no"}
            onChange={(e) =>
              editPractice(
                e.target.value === "yes"
                  ? { sequence: ["", "", "", ""] }
                  : {
                      sequence: undefined,
                      firstFormat:
                        practice.firstFormat === "sequence"
                          ? undefined
                          : practice.firstFormat,
                      followFormat:
                        practice.followFormat === "sequence"
                          ? undefined
                          : practice.followFormat,
                    },
              )
            }
          >
            <option value="no">No ordered steps</option>
            <option value="yes">Include four ordered steps</option>
          </select>
        </label>
        {practice.sequence?.map((line, i) => (
          <label key={i}>
            Step {i + 1}
            <input
              required
              value={line}
              minLength={3}
              maxLength={600}
              onChange={(e) =>
                editPractice({
                  sequence: practice.sequence!.map((v, j) =>
                    i === j ? e.target.value : v,
                  ),
                })
              }
            />
          </label>
        ))}
        {(["firstFormat", "followFormat"] as const).map((field, i) => (
          <label key={field}>
            Checkpoint {i + 1} format
            <select
              value={practice[field] ?? ""}
              onChange={(e) =>
                editPractice({ [field]: e.target.value || undefined })
              }
            >
              <option value="">Automatic</option>
              <option value="single">Single response</option>
              <option value="multiple">Select all that apply</option>
              <option value="classify">Classify actions</option>
              {practice.sequence && (
                <option value="sequence">Order the steps</option>
              )}
            </select>
          </label>
        ))}
      </details>
    </details>
  );
}
export function ManualPage({
  d,
  refresh,
}: {
  d: Data;
  refresh: () => Promise<void>;
}) {
  const [edit, setEdit] = useState<{ p?: Policy; base: number } | null>(null),
    [custom, setCustom] = useState(false),
    [history, setHistory] = useState(false),
    [past, setPast] = useState<Revision | null>(null),
    [tab, setTab] = useState("Policies"),
    act = useAction();
  const activeClause = location.hash.split("/")[1];
  useEffect(() => {
    if (!activeClause) return;
    setTab("Policies");
    const frame = requestAnimationFrame(() =>
      document.getElementById("policy-" + activeClause)?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [activeClause]);
  return (
    <>
      <ProjectReview key={d.projectDraft?.id ?? 0} d={d} refresh={refresh} />
      <div className="toolbar">
        <div className="tabs">
          {["Policies", "HR services"].map((x) => (
            <button
              className={tab === x ? "on" : ""}
              key={x}
              onClick={() => setTab(x)}
            >
              {x}
            </button>
          ))}
        </div>
        <div className="actions">
          <button className="btn small" onClick={() => setHistory(true)}>
            <History />
            History
          </button>
          {!publicDemo && (
            <button
              className="btn primary small"
              onClick={() => {
                setCustom(false);
                setEdit({ base: d.revision.version });
              }}
            >
              <Plus />
              New policy
            </button>
          )}
        </div>
      </div>
      {tab === "HR services" ? (
        <div className="panel doc-list">
          {handbook.map((p) => (
            <article key={p.category}>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
              <small>Related procedures · {p.relatedPolicies.join(", ")}</small>
            </article>
          ))}
        </div>
      ) : (
        <section className="panel doc-list">
          <div className="panel-head">
            <h2>Shared policies</h2>
            <span className="muted">Edition {d.revision.version}</span>
          </div>
          {d.revision.docs.map((p) => (
            <article key={p.id} id={"policy-" + p.id} tabIndex={-1}>
              <div className="policy-heading">
                <span className="policy-id">{p.id}</span>
                <h3>{p.title}</h3>
                {!publicDemo && !p.projectContext && (
                  <button
                    className="icon-btn"
                    aria-label={"Edit " + p.title}
                    onClick={() => {
                      setCustom(false);
                      setEdit({ p, base: d.revision.version });
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                )}
              </div>
              <p>{p.rule}</p>
              {p.projectContext && (
                <p>
                  <b>{p.projectContext.owner}</b> · {p.projectContext.trigger}{" "}
                  {p.projectContext.response}
                </p>
              )}
              <Source p={p} />
            </article>
          ))}
        </section>
      )}
      {edit && (
        <Dialog
          title={edit.p ? "Revise policy" : "New policy"}
          onClose={() => setEdit(null)}
        >
          <p className="hint">
            Publishing creates a new manual edition and regenerates this
            policy’s required training.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              act.run(async () => {
                await api("/api/manual", {
                  baseVersion: edit.base,
                  reason: f.reason,
                  policy: {
                    ...f,
                    ...(f.casebook
                      ? { studies: JSON.parse(String(f.casebook)) }
                      : {}),
                    caseNote: f.caseNote || undefined,
                    ...(custom ? { wrong: [f.wrong1, f.wrong2] } : {}),
                  },
                });
                await refresh();
                setEdit(null);
              });
            }}
          >
            <div className="two">
              <label>
                Policy ID
                <input
                  name="id"
                  defaultValue={edit.p?.id}
                  readOnly={!!edit.p}
                  placeholder="HR-03"
                  pattern="[A-Z]{2,8}-[0-9]{2,4}"
                  required
                />
              </label>
              <label>
                Section
                <input
                  name="section"
                  defaultValue={edit.p?.section}
                  maxLength={60}
                  required
                />
              </label>
            </div>
            <label>
              Policy title
              <input
                name="title"
                defaultValue={edit.p?.title}
                required
                maxLength={75}
              />
            </label>
            <label>
              Evidence basis
              <select name="source" defaultValue={edit.p?.source ?? "local"}>
                {evidenceIds.map((id) => (
                  <option key={id} value={id}>
                    {evidence[id].title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Manual case note or local rationale
              <textarea
                name="caseNote"
                minLength={5}
                maxLength={600}
                defaultValue={edit.p?.caseNote}
                placeholder="Identify the observed event and its relevance. This passage is used in the lesson."
              />
            </label>
            <label>
              Rule
              <textarea
                name="rule"
                defaultValue={edit.p?.rule}
                minLength={10}
                maxLength={600}
                required
              />
            </label>
            {edit.p?.studies ? (
              <CasebookEditor policy={edit.p} />
            ) : (
              <label className="check">
                <input
                  type="checkbox"
                  checked={custom}
                  onChange={(e) => setCustom(e.target.checked)}
                />
                Customize the generated scenario and quiz
              </label>
            )}
            {custom && (
              <>
                <label>
                  Training scenario
                  <textarea
                    name="scenario"
                    defaultValue={edit.p?.scenario}
                    minLength={10}
                    maxLength={330}
                    required
                  />
                </label>
                <label>
                  Expected action
                  <input
                    name="action"
                    defaultValue={edit.p?.action}
                    minLength={5}
                    maxLength={600}
                    required
                  />
                </label>
                {[0, 1].map((i) => (
                  <label key={i}>
                    Incorrect choice {i + 1}
                    <input
                      name={"wrong" + (i + 1)}
                      defaultValue={edit.p?.wrong[i]}
                      required
                      minLength={3}
                      maxLength={240}
                    />
                  </label>
                ))}
              </>
            )}
            <label>
              Reason for this change
              <textarea
                name="reason"
                required
                minLength={3}
                maxLength={1600}
                placeholder="What happened, and how will this revision help?"
              />
            </label>
            {act.error}
            <button className="btn primary" disabled={act.busy}>
              Publish revision
            </button>
          </form>
        </Dialog>
      )}
      {history && (
        <Dialog
          title="Revision history"
          onClose={() => {
            setHistory(false);
            setPast(null);
          }}
          wide
        >
          {d.history.map((r) => (
            <button
              className="history-row"
              key={r.version}
              onClick={() =>
                act.run(async () =>
                  setPast(await api("/api/manual/" + r.version)),
                )
              }
            >
              <strong>Edition {r.version}</strong>
              <span>
                {r.reason}
                <small>
                  {r.author} · {new Date(r.created).toLocaleString()}
                </small>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
          {act.error}
          {past && (
            <>
              <h3>Edition {past.version}</h3>
              <ReadPolicies docs={past.docs} />
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
type Stage = {
  reference: {
    ruleId: string;
    title: string;
    edition: number;
    rule: string;
    caseNote: string;
    basis: string;
  };
  checkpoint: number;
  cleared: number;
  video: string;
  transcript: string[];
  question: string;
  options: string[];
  outcome: string;
  kind?: ActivityKind;
  instruction?: string;
};
const activityNames: Record<ActivityKind, string> = {
  single: "Choose a response",
  multiple: "Select all that apply",
  classify: "Review the actions",
  sequence: "Put the steps in order",
};
export function LessonDialog({
  film,
  close,
  token,
  onPass,
  locked = false,
}: {
  film: Film;
  close: () => void;
  token?: string;
  onPass?: () => Promise<void>;
  locked?: boolean;
}) {
  const [scene, setScene] = useState<Stage | null>(null);
  const [requested, request] = useState<number>(),
    [attempt, retry] = useState(0);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [view, setView] = useState<"film" | "transcript">("film");
  const [selection, select] = useState<number[]>([]),
    [ratings, rate] = useState<(boolean | null)[]>([null, null, null, null]);
  const [feedback, report] = useState<{
    passed: boolean;
    feedback: string;
  } | null>(null);
  const [unplayable, setUnplayable] = useState(false);
  const [ended, setEnded] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    autoPlay = useRef(false);
  const position = useRef(0);
  const panel = useRef<HTMLElement>(null),
    act = useAction();
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    api<Stage>(
      (token ? "/api/academy/lesson/" : "/api/lesson/") +
        film.key +
        (requested === undefined ? "" : "?checkpoint=" + requested),
      undefined,
      token,
    )
      .then((s) => {
        if (!live) return;
        position.current = 0;
        setScene(s);
        select([]);
        rate([null, null, null, null]);
        report(null);
        setUnplayable(false);
        setEnded(false);
        panel.current?.scrollTo(0, 0);
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [film.key, token, requested, attempt]);
  const finished = scene?.checkpoint === 2,
    kind = scene?.kind ?? "single";
  const frozen = loading || locked || act.busy || !!feedback?.passed || !!error;
  const ready =
    kind === "classify"
      ? ratings.every((x) => x !== null)
      : kind === "sequence"
        ? selection.length === 4
        : selection.length > 0;
  const readable =
    view === "transcript" || unplayable || film.filmStatus !== "Ready";
  function pick(i: number) {
    video.current?.pause();
    report(null);
    select((previous) =>
      kind === "single"
        ? [i]
        : previous.includes(i)
          ? previous.filter((x) => x !== i)
          : [...previous, i],
    );
  }
  function next(step: number) {
    autoPlay.current = !readable;
    setLoading(true);
    request(step);
  }
  const stepName = finished
    ? "Debrief"
    : scene?.checkpoint === 1
      ? "The follow-up"
      : "The first decision";
  return (
    <Dialog workspace title={film.title} onClose={close}>
      <div className="lesson-ribbon">
        <span>
          <Clapperboard size={16} /> {film.id} <i />{" "}
          {token ? "Employee training" : "Administrator preview"}
        </span>
        <ol aria-label="Lesson progress">
          {["First decision", "Follow-up", "Debrief"].map((label, i) => (
            <li
              key={label}
              aria-current={scene?.checkpoint === i ? "step" : undefined}
              className={(scene?.checkpoint ?? 0) > i ? "done" : ""}
            >
              <b>
                {(scene?.checkpoint ?? 0) > i ? (
                  <CheckCircle2 size={13} />
                ) : (
                  i + 1
                )}
              </b>
              {label}
            </li>
          ))}
        </ol>
      </div>
      <div className="lesson-studio">
        <section className="screen-column" aria-label="Lesson media">
          <div className="screen-tools">
            <strong>{stepName}</strong>
            <div className="media-tabs" aria-label="Presentation">
              {(["film", "transcript"] as const).map((x) => (
                <button
                  key={x}
                  type="button"
                  aria-pressed={readable === (x === "transcript")}
                  disabled={
                    x === "film" && (unplayable || film.filmStatus !== "Ready")
                  }
                  onClick={() => {
                    video.current?.pause();
                    setView(x);
                  }}
                >
                  {x === "film" ? "Video" : "Transcript"}
                </button>
              ))}
            </div>
          </div>
          <div className={"lesson-monitor" + (readable ? " reading" : "")}>
            {!scene ? (
              <p role="status">Opening lesson…</p>
            ) : readable ? (
              <div
                className="scene-script"
                tabIndex={0}
                aria-label="Scene transcript"
              >
                {(unplayable || film.filmStatus !== "Ready") && (
                  <p role="status">
                    {unplayable ? "Video unavailable" : film.filmStatus} · Read
                    the scene below.
                  </p>
                )}
                {scene.transcript.map((line, i) => {
                  const n = line.indexOf(" — ");
                  return (
                    <p key={i}>
                      <b>{line.slice(0, n)}</b>
                      {line.slice(n + 3)}
                    </p>
                  );
                })}
                {!token && film.filmStatus === "Render failed" && (
                  <button
                    className="btn small"
                    onClick={() =>
                      act.run(async () => {
                        await api("/api/retry-film", { id: film.id });
                        close();
                      })
                    }
                  >
                    Retry render
                  </button>
                )}
              </div>
            ) : (
              <LessonFilm
                key={scene.video}
                src={scene.video}
                title={film.title + " · " + stepName}
                video={video}
                position={position}
                autoPlay={autoPlay}
                onError={() => setUnplayable(true)}
                onEnd={() => setEnded(true)}
              />
            )}
          </div>
          <div className="assignment-note">
            <span>Assignment</span>
            <strong>{film.assignment}</strong>
            <small>
              {film.owner} · {film.channel}
            </small>
          </div>
        </section>
        <section
          className="exercise-column"
          ref={panel}
          aria-label="Lesson activity"
          aria-busy={loading}
        >
          {error && (
            <p role="alert" className="notice">
              {error}{" "}
              <button className="btn small" onClick={() => retry((x) => x + 1)}>
                Retry
              </button>
            </p>
          )}
          {scene &&
            (finished ? (
              <div className="debrief-card">
                <CheckCircle2 size={30} />
                <small>Both checkpoints passed</small>
                <h3>{token ? "Lesson complete" : "Preview complete"}</h3>
                <p>{scene.outcome}</p>
                <button className="btn primary" onClick={close}>
                  Back to training
                </button>
                <button className="text-btn" onClick={() => next(0)}>
                  <RotateCcw size={15} /> Replay lesson
                </button>
              </div>
            ) : (
              <form
                className="lesson-activity"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (frozen || !ready) return;
                  video.current?.pause();
                  act.run(async () => {
                    const answer: Answer =
                      kind === "classify"
                        ? { ratings: ratings.map((x) => x === true) }
                        : kind === "single"
                          ? selection[0]!
                          : selection;
                    const result = await api(
                      token ? "/api/academy/quiz" : "/api/preview-quiz",
                      { key: film.key, checkpoint: scene.checkpoint, answer },
                      token,
                    );
                    report(result);
                    if (result.passed && onPass) await onPass();
                  });
                }}
              >
                <div className="exercise-meta">
                  <span>Checkpoint {scene.checkpoint + 1} of 2</span>
                  <span>{activityNames[kind]}</span>
                </div>
                <h3>{scene.question}</h3>
                <p className="exercise-instruction">{scene.instruction}</p>
                <fieldset
                  disabled={frozen}
                  aria-label={scene.question}
                  className="response-list"
                >
                  {scene.options.map((o, i) => {
                    const ix = selection.indexOf(i);
                    if (kind === "classify")
                      return (
                        <div className="rating-row" key={o}>
                          <span>{o}</span>
                          <div role="group" aria-label={o}>
                            {[true, false].map((v) => (
                              <button
                                type="button"
                                key={String(v)}
                                aria-pressed={ratings[i] === v}
                                onClick={() => {
                                  video.current?.pause();
                                  report(null);
                                  rate((prev) =>
                                    prev.map((x, j) => (j === i ? v : x)),
                                  );
                                }}
                              >
                                {v ? "Follows policy" : "Needs correction"}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    if (kind === "sequence")
                      return (
                        <button
                          className="order-row"
                          key={o}
                          type="button"
                          aria-pressed={ix >= 0}
                          onClick={() => pick(i)}
                        >
                          <b>{ix >= 0 ? ix + 1 : "+"}</b>
                          <span>{o}</span>
                        </button>
                      );
                    return (
                      <label className="response-row" key={o}>
                        <input
                          type={kind === "single" ? "radio" : "checkbox"}
                          name="response"
                          checked={ix >= 0}
                          onChange={() => pick(i)}
                        />
                        <span>{o}</span>
                      </label>
                    );
                  })}
                </fieldset>
                {kind === "sequence" && !feedback?.passed && (
                  <div className="order-meta">
                    <span aria-live="polite">
                      {selection.length} of 4 placed
                    </span>
                    <button
                      type="button"
                      disabled={frozen || !selection.length}
                      className="text-btn"
                      onClick={() => {
                        select([]);
                        report(null);
                      }}
                    >
                      Start over
                    </button>
                  </div>
                )}
                {locked && (
                  <p className="notice">
                    Read the current employee manual to unlock this checkpoint.
                  </p>
                )}
                <div role="status" aria-live="polite">
                  {feedback && (
                    <p
                      className={
                        feedback.passed ? "correct-feedback" : "notice"
                      }
                    >
                      <b>
                        {feedback.passed ? "Correct. " : "Take another look. "}
                      </b>
                      {feedback.feedback}
                    </p>
                  )}
                  {ended && !feedback && (
                    <span className="sr-only">
                      Scene complete. Your checkpoint is ready.
                    </span>
                  )}
                </div>
                {feedback?.passed ? (
                  <button
                    className="btn primary activity-submit"
                    type="button"
                    disabled={loading}
                    onClick={() => next(scene.checkpoint + 1)}
                  >
                    {scene.checkpoint === 0
                      ? "Continue to the follow-up"
                      : "Watch the debrief"}{" "}
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    className="btn primary activity-submit"
                    disabled={frozen || !ready}
                  >
                    Check answer <ArrowRight size={16} />
                  </button>
                )}
              </form>
            ))}
          {act.error}
          {scene?.reference && (
            <details className="lesson-reference">
              <summary>Handbook reference · {scene.reference.ruleId}</summary>
              <h4>{scene.reference.title}</h4>
              <p>{scene.reference.rule}</p>
              <p>
                <b>{scene.reference.basis}.</b> {scene.reference.caseNote}
              </p>
              <small>Edition {scene.reference.edition}</small>
            </details>
          )}
        </section>
      </div>
    </Dialog>
  );
}
export function Training({
  lessons,
  progress,
  choose,
}: {
  lessons: Film[];
  progress?: Progress;
  choose: (l: Film) => void;
}) {
  const [query, search] = useState(""),
    [topic, pick] = useState("All topics"),
    [page, turn] = useState(0);
  const topics = [...new Set(lessons.map((l) => l.section))],
    byKey = new Map(progress?.lessons.map((l) => [l.key, l]));
  const filtered = lessons.filter(
    (l) =>
      (topic === "All topics" || l.section === topic) &&
      [l.title, l.id, l.section, l.assignment]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const size = 12,
    pages = Math.max(1, Math.ceil(filtered.length / size)),
    current = Math.min(page, pages - 1);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Required curriculum</h2>
        <span className="muted">
          {progress
            ? progress.lessons.filter((l) => l.passed).length + " / "
            : ""}
          {lessons.length} lessons
        </span>
      </div>
      <div className="course-filters">
        <label className="course-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="Search lessons"
            placeholder="Find a lesson or assignment"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              turn(0);
            }}
          />
        </label>
        <select
          aria-label="Filter by topic"
          value={topic}
          onChange={(e) => {
            pick(e.target.value);
            turn(0);
          }}
        >
          {["All topics", ...topics].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="course-grid">
        {filtered.slice(current * size, (current + 1) * size).map((l) => {
          const record = byKey.get(l.key);
          return (
            <button
              className="course-card"
              key={l.key}
              onClick={() => choose(l)}
            >
              <div className="course-still">
                <Clapperboard size={24} />
                {l.filmStatus === "Ready" && (
                  <img
                    src={sitePath("/training/" + l.key + ".jpg")}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                )}
              </div>
              <span className="course-info">
                <small>
                  {l.id} · {l.section}
                </small>
                <strong>{l.title}</strong>
              </span>
              <span className="lesson-action">
                {record?.passed
                  ? "Review"
                  : record?.cleared
                    ? "Resume"
                    : l.filmStatus === "Ready"
                      ? "Start lesson"
                      : "Read scene"}{" "}
                <Play size={14} />
              </span>
            </button>
          );
        })}
      </div>
      {!filtered.length && (
        <p className="padded">
          No lessons match these filters.{" "}
          <button
            className="btn small"
            onClick={() => {
              search("");
              pick("All topics");
              turn(0);
            }}
          >
            Clear filters
          </button>
        </p>
      )}
      {!!filtered.length && (
        <div className="course-pages">
          <span aria-live="polite">
            {current * size + 1}–
            {Math.min(filtered.length, (current + 1) * size)} of{" "}
            {filtered.length} lessons
          </span>
          <div>
            <button
              className="btn small"
              disabled={current === 0}
              onClick={() => turn(current - 1)}
            >
              Previous
            </button>
            <button
              className="btn small"
              disabled={current === pages - 1}
              onClick={() => turn(current + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
export function Academy() {
  const [token, setToken] = useState(() => {
    const t = new URLSearchParams(location.hash.slice(1)).get("token");
    if (t) {
      sessionStorage.setItem("hr-token", t);
      history.replaceState(null, "", location.pathname);
    }
    return t ?? sessionStorage.getItem("hr-token") ?? "";
  });
  const [data, setData] = useState<any>(null),
    [rev, setRev] = useState<Revision | null>(null),
    [open, setOpen] = useState<Film | null>(null),
    act = useAction();
  async function refresh() {
    if (token) setData(await api("/api/academy", undefined, token));
  }
  useEffect(() => {
    if (!token) return;
    let active = true;
    const load = async () => {
      const next = await api("/api/academy", undefined, token);
      if (active) setData(next);
    };
    act.run(load);
    const timer = window.setInterval(() => {
      load().catch(() => {});
    }, 4500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [token]);
  return (
    <main className="academy">
      <div className="brand portal-brand">
        <GraduationCap />
        AgentDay
      </div>
      <h1>Employee training room</h1>
      {!data ? (
        <form
          className="panel padded"
          onSubmit={(e) => {
            e.preventDefault();
            const t = String(new FormData(e.currentTarget).get("token")).trim();
            sessionStorage.setItem("hr-token", t);
            setToken(t);
            if (t === token) act.run(refresh);
          }}
        >
          <label>
            Your employee access token
            <input name="token" type="password" required />
          </label>
          {act.error}
          <button className="btn primary">Enter training room</button>
          <a href="/join">Register as an employee</a>
        </form>
      ) : (
        <>
          <p className="muted">
            Signed in as {data.agent.name} · {data.badge} · Manual edition{" "}
            {data.progress.version}
          </p>
          <button
            className="btn"
            onClick={() =>
              act.run(async () => {
                setRev(await api("/api/academy/read", {}, token));
                await refresh();
              })
            }
          >
            <BookOpen />
            Read current manual
          </button>
          {act.error}
          {rev && (
            <Dialog
              title={"Employee manual · edition " + rev.version}
              onClose={() => setRev(null)}
              wide
            >
              <ReadPolicies docs={rev.docs} />
              <h3>HR services</h3>
              {handbook.map((s) => (
                <p key={s.category}>
                  <b>{s.category}.</b> {s.text}
                </p>
              ))}
            </Dialog>
          )}
          <Training
            lessons={data.lessons}
            progress={data.progress}
            choose={setOpen}
          />
          {open && (
            <LessonDialog
              key={data.lessons.find((l: Film) => l.id === open.id)?.key}
              film={data.lessons.find((l: Film) => l.id === open.id) ?? open}
              token={token}
              onPass={refresh}
              locked={!data.progress.manualRead}
              close={() => setOpen(null)}
            />
          )}
          <h2>Messages from HR</h2>
          {data.notices.length ? (
            data.notices.map((x: any) => (
              <article className="entry" key={x.id}>
                <strong>{x.sender}</strong>
                <p>{x.body}</p>
              </article>
            ))
          ) : (
            <p>No messages yet.</p>
          )}
          <button
            className="btn small"
            onClick={() => {
              sessionStorage.removeItem("hr-token");
              setToken("");
              setData(null);
              setRev(null);
            }}
          >
            Sign out
          </button>
        </>
      )}
    </main>
  );
}
