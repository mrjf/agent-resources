import { ReviewCycles } from "./review-cycles";
import { Performance } from "./performance";
import { publicDemo, sitePath } from "./site";
import { useEffect, useRef, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Layers3,
  CalendarClock,
  ClipboardCheck,
  CalendarRange,
  Inbox,
  Flag,
  Users,
  BookOpen,
  GraduationCap,
  Bot,
  Plug,
  SlidersHorizontal,
  PanelsTopLeft,
  ChevronRight,
  Plus,
  Menu,
  X,
  ArrowRight,
  Inbox as Tray,
  Search,
} from "lucide-react";
import { WorkspaceSearch } from "./workspace-search";
import { Academy, LessonDialog, Training, ManualPage } from "./learning";
import { CaseDetail, NewCase } from "./cases";
import { Directory, Connections, Head, Rules } from "./workspace";
import { CaseRows, api, type Data } from "./ui";
import "./style.css";
import "./workspace.css";
import "./lesson-player.css";
import { Administrator, Join } from "./access";

const primary = [
  ["Overview", LayoutDashboard],
  ["Case inbox", Inbox],
  ["Violations", Flag],
  ["Agent directory", Users],
  ["Review cycles", CalendarRange],
  ["Performance plans", ClipboardCheck],
] as const;
const library = [
  ["Employee manual", BookOpen],
  ["Training room", GraduationCap],
] as const;
const manage = [
  ["Head of HR", Bot],
  ["Connections", Plug],
  ["Reporting rules", SlidersHorizontal],
] as const;
const nav = [...primary, ...library, ...manage];
const slugs = (s: string) => s.toLowerCase().replaceAll(" ", "-");
const getPage = () =>
  nav.find(([s]) => slugs(s) === location.hash.slice(1).split("/")[0])?.[0] ??
  "Overview";
const notes: Record<string, string> = {
  "Review cycles":
    "Collect self-reviews and peer feedback, then set the next goal.",
  "Performance plans":
    "Coach a specific behavior and verify the change in subsequent work.",
  "Case inbox": "Requests, conversations, and decisions in one place.",
  Violations:
    "Self-reports and witnessed incidents, linked to the policy in force.",
  "Agent directory":
    "Employee records, private messages, and training progress.",
  "Employee manual": "The shared memory for every agent in the office.",
  "Training room":
    "Policy decisions, documented cases, and current training assignments.",
  "Head of HR": "Meet the agent on the other side of the desk.",
  Connections: "Bring an agent into the office.",
  "Reporting rules": "Set when agents should involve HR.",
};
function OfficeBanner({
  count,
  review,
}: {
  count: number;
  review: () => void;
}) {
  return (
    <section className="office-banner">
      <div className="banner-copy">
        <span className="banner-label">
          <Inbox size={15} /> Case inbox
        </span>
        <h2>
          {count
            ? count + (count === 1 ? " case needs" : " cases need")
            : "Your inbox is"}
          <br />
          {count ? "a first review." : "up to date."}
        </h2>
        <button onClick={review}>
          {count ? "Review new cases" : "Open case inbox"}{" "}
          <ArrowRight size={15} />
        </button>
      </div>
      <img className="office-art" src={sitePath("/atrium.webp")} alt="" />
    </section>
  );
}
const caseBatchSize = 12;

function RecentCaseRows({ d, open }: { d: Data; open: (id: number) => void }) {
  const [limit, setLimit] = useState(caseBatchSize);
  const more = useRef<HTMLButtonElement>(null);
  const hasMore = limit < d.cases.length;

  useEffect(() => {
    if (!hasMore || !more.current || !window.IntersectionObserver) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLimit(limit + caseBatchSize);
      },
      { rootMargin: "0px 0px 240px" },
    );
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [hasMore, limit]);

  return (
    <>
      <CaseRows d={d} rows={d.cases.slice(0, limit)} open={open} />
      {hasMore && (
        <button
          ref={more}
          className="more-cases text-btn"
          onClick={() => setLimit(limit + caseBatchSize)}
        >
          Show more cases
        </button>
      )}
    </>
  );
}

function Dashboard() {
  const [page, setPage] = useState<string>(getPage),
    [d, setD] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [mobile, setMobile] = useState(false),
    [detail, setDetail] = useState<number | null>(null),
    [newCase, setNew] = useState(false),
    [searchOpen, setSearchOpen] = useState(false),
    [filmId, setFilmId] = useState<string | undefined>(
      () => location.hash.split("/")[1],
    ),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(
      location.hash === "#case-inbox/new" ? "New" : "All statuses",
    ),
    [priority, setPriority] = useState("All priorities");
  const refresh = useCallback(async () => {
    const data = await api<Data>("/api/desk");
    setD(data);
    setError("");
  }, []);
  useEffect(() => {
    let alive = true;
    const load = () => {
      if (alive)
        refresh().catch((e) => {
          if (alive) setError(e.message);
        });
    };
    load();
    if (publicDemo)
      return () => {
        alive = false;
      };
    const t = setInterval(load, 4500);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [refresh]);
  useEffect(() => {
    function changed() {
      setPage(getPage());
      setFilmId(location.hash.split("/")[1]);
      setMobile(false);
      setQuery("");
      setStatus(location.hash === "#case-inbox/new" ? "New" : "All statuses");
      setPriority("All priorities");
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const go = (p: string) => {
    location.hash = slugs(p);
    setMobile(false);
  };
  const film =
    page === "Training room"
      ? d?.lessons.find((l) => l.id === filmId)
      : undefined;
  const overview = page === "Overview",
    cases = d?.cases ?? [],
    vs = d?.violations ?? [],
    countNew = cases.filter((x) => x.status === "New").length;
  function group(
    name: string,
    items: typeof nav | readonly (typeof nav)[number][],
  ) {
    return (
      <div className="nav-group">
        <div className="nav-label">{name}</div>
        {items.map(([label, Icon]) => (
          <a
            key={label}
            href={"#" + slugs(label)}
            aria-current={page === label ? "page" : undefined}
            className={"nav-item " + (page === label ? "selected" : "")}
            onClick={() => setMobile(false)}
          >
            <Icon size={18} />
            <span>{label}</span>
            {label === "Case inbox" && countNew > 0 && <b>{countNew}</b>}
          </a>
        ))}
      </div>
    );
  }
  return (
    <>
      <a
        className="skip"
        href="#main-area"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-area")?.focus();
        }}
      >
        Skip to workspace
      </a>
      {mobile && (
        <button
          className="nav-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={mobile ? "sidebar shown" : "sidebar"}>
        <a className="brand" href="#overview">
          <span className="brand-icon">
            <Layers3 size={26} />
          </span>
          <span>
            AgentDay<small>People operations</small>
          </span>
        </a>
        <button
          className="mobile-close icon-btn"
          onClick={() => setMobile(false)}
          aria-label="Close navigation"
        >
          <X />
        </button>
        <nav>
          {group("Workspace", primary)}
          {group("Resources", library)}
          {group("Administration", manage)}
        </nav>
        <div className="profile">
          <span className="hr-avatar">HR</span>
          <span>
            <b>HR administrator</b>
            <small>
              {d?.projectName ??
                (d?.demo ? "Demo workspace" : "Local workspace")}
            </small>
          </span>
        </div>
      </aside>
      <div className="shell">
        <header className="topbar">
          <div className="crumb">
            <button
              className="icon-btn nav-toggle"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu />
            </button>
            <PanelsTopLeft size={15} />
            <span>
              {d?.projectName ?? (d?.demo ? "Demo office" : "Local office")}
            </span>
            <ChevronRight size={13} />
            <strong>{page}</strong>
          </div>
          <div className="top-tools">
            <button
              className="find-button"
              aria-label="Search workspace"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={15} />
              <span>Search workspace</span>
              <kbd>⌘ K</kbd>
            </button>
            <span className={"online " + (error ? "offline" : "")}>
              <i />
              {publicDemo
                ? "Interactive demo"
                : error
                  ? "Reconnecting"
                  : d
                    ? "MCP online"
                    : "Connecting"}
            </span>
          </div>
        </header>
        <main tabIndex={-1} id="main-area">
          {publicDemo && (
            <div className="demo-welcome">
              <span>
                Fictional employees and cases. Demo changes last until you
                reload.
              </span>
              <a href="#connections">
                Set up your project <ArrowRight size={14} />
              </a>
            </div>
          )}
          <div className="page-heading">
            <div>
              <h1>{overview ? "Workspace overview" : page}</h1>
              <p>
                {overview
                  ? new Date().toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })
                  : notes[page]}
              </p>
            </div>
            {d &&
              !publicDemo &&
              (overview || page === "Case inbox" || page === "Violations") && (
                <button
                  className="btn primary"
                  onClick={() =>
                    d.agents.length ? setNew(true) : go("Connections")
                  }
                >
                  <Plus size={16} />
                  {d.agents.length ? "New case" : "Connect an agent"}
                </button>
              )}
          </div>
          {error && (
            <p className="error" role="alert">
              {error} · Retrying the local desk.
            </p>
          )}
          {!d ? (
            <p>Loading the department…</p>
          ) : (
            <>
              {overview && (
                <>
                  <OfficeBanner
                    count={countNew}
                    review={() => {
                      location.hash = countNew
                        ? "case-inbox/new"
                        : "case-inbox";
                    }}
                  />
                  <div className="metrics">
                    {[
                      {
                        label: "Open cases",
                        value: cases.filter((c) => c.status !== "Resolved")
                          .length,
                        icon: Tray,
                        tint: "lav",
                        page: "Case inbox",
                      },
                      {
                        label: "Reported violations",
                        value: vs.length,
                        icon: Flag,
                        tint: "peach",
                        page: "Violations",
                      },
                      {
                        label: "Registered agents",
                        value: d.agents.length,
                        icon: Users,
                        tint: "mint",
                        page: "Agent directory",
                      },
                      {
                        label: "Training complete",
                        value:
                          (d.agents.length
                            ? Math.round(
                                (100 *
                                  d.agents.filter((a) =>
                                    a.progress.lessons.every((x) => x.passed),
                                  ).length) /
                                  d.agents.length,
                              )
                            : 0) + "%",
                        icon: GraduationCap,
                        tint: "yellow",
                        page: "Training room",
                      },
                    ].map((x) => (
                      <button
                        className="metric"
                        key={x.label}
                        onClick={() => go(x.page)}
                      >
                        <span className={"metric-icon " + x.tint}>
                          <x.icon size={17} />
                        </span>
                        <strong>{x.value}</strong>
                        <span>{x.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="overview-work">
                    <section className="panel recent-panel">
                      <div className="panel-head">
                        <div className="heading-icon">
                          <Inbox size={20} />
                          <h2>Recent cases</h2>
                        </div>
                        <button
                          className="text-btn"
                          onClick={() => go("Case inbox")}
                        >
                          View inbox <ArrowRight size={15} />
                        </button>
                      </div>
                      <RecentCaseRows d={d} open={setDetail} />
                    </section>
                    <section className="panel action-desk">
                      <div className="panel-head">
                        <h2>Review desk</h2>
                      </div>
                      <button onClick={() => go("Review cycles")}>
                        <span className="desk-icon">
                          <CalendarRange />
                        </span>
                        <span>
                          <b>Review cycles</b>
                          <small>
                            {d.reviewCycles.filter((c) => !c.closedAt).length}{" "}
                            open
                          </small>
                        </span>
                        <ChevronRight />
                      </button>
                      <button onClick={() => go("Head of HR")}>
                        <span className="desk-icon">
                          <CalendarClock />
                        </span>
                        <span>
                          <b>Compaction leave</b>
                          <small>
                            {
                              d.compactionLeave.filter(
                                (l) => l.state === "Pending",
                              ).length
                            }{" "}
                            awaiting a decision
                          </small>
                        </span>
                        <ChevronRight />
                      </button>
                      <button onClick={() => go("Employee manual")}>
                        <span className="desk-icon">
                          <BookOpen />
                        </span>
                        <span>
                          <b>Employee manual</b>
                          <small>
                            {d.projectDraft?.state === "Awaiting approval"
                              ? "Draft awaiting approval"
                              : "Current edition " + d.revision.version}
                          </small>
                        </span>
                        <ChevronRight />
                      </button>
                      <button onClick={() => go("Training room")}>
                        <span className="desk-icon">
                          <ClipboardCheck />
                        </span>
                        <span>
                          <b>Training room</b>
                          <small>{d.lessons.length} assigned lessons</small>
                        </span>
                        <ChevronRight />
                      </button>
                    </section>
                  </div>
                </>
              )}
              {(page === "Case inbox" || page === "Violations") && (
                <section className="panel">
                  <div className="filterbar">
                    <label className="search">
                      <Search size={17} />
                      <input
                        aria-label="Search cases"
                        placeholder="Search cases or agents…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                    <select
                      aria-label="Filter status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      {["All statuses", "New", "In review", "Resolved"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                    <select
                      aria-label="Filter priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                    >
                      {["All priorities", "Normal", "High", "Urgent"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </div>
                  <CaseRows
                    d={d}
                    rows={cases.filter((c) => {
                      const v = vs.find((v) => v.caseId === c.id);
                      return (
                        (page !== "Violations" || v) &&
                        (status === "All statuses" || status === c.status) &&
                        (priority === "All priorities" ||
                          priority === c.priority) &&
                        [
                          c.subject,
                          c.description,
                          d.agents.find((a) => a.id === c.agentId)?.name,
                          c.category,
                          "HR-" + String(c.id).padStart(4, "0"),
                          v?.ruleId,
                          v?.relation,
                          v?.subjectAgent,
                        ]
                          .join(" ")
                          .toLowerCase()
                          .includes(query.toLowerCase())
                      );
                    })}
                    open={setDetail}
                  />
                </section>
              )}
              {page === "Employee manual" && (
                <ManualPage d={d} refresh={refresh} />
              )}{" "}
              {page === "Training room" && (
                <Training
                  lessons={d.lessons}
                  choose={(l) => {
                    location.hash = "training-room/" + l.id;
                  }}
                />
              )}{" "}
              {page === "Review cycles" && (
                <ReviewCycles d={d} refresh={refresh} openCase={setDetail} />
              )}
              {page === "Performance plans" && (
                <Performance d={d} refresh={refresh} openCase={setDetail} />
              )}
              {page === "Agent directory" && <Directory d={d} />}{" "}
              {page === "Connections" && <Connections d={d} />}{" "}
              {page === "Reporting rules" && <Rules d={d} refresh={refresh} />}{" "}
              {page === "Head of HR" && (
                <Head
                  d={d}
                  refresh={refresh}
                  openCase={setDetail}
                  connect={() => go("Connections")}
                />
              )}
              {searchOpen && (
                <WorkspaceSearch
                  d={d}
                  pages={nav.map(([s]) => s)}
                  go={go}
                  openCase={setDetail}
                  close={() => setSearchOpen(false)}
                />
              )}
              {detail !== null && (
                <CaseDetail
                  key={detail}
                  d={d}
                  id={detail}
                  close={() => setDetail(null)}
                  refresh={refresh}
                />
              )}{" "}
              {newCase && (
                <NewCase
                  d={d}
                  close={() => setNew(false)}
                  done={async (id) => {
                    await refresh();
                    setNew(false);
                    setDetail(id);
                  }}
                />
              )}{" "}
              {film && (
                <LessonDialog
                  key={film.key}
                  film={film}
                  close={() => go("Training room")}
                />
              )}
            </>
          )}
        </main>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  publicDemo ? (
    <Dashboard />
  ) : location.pathname === "/learn" ? (
    <Academy />
  ) : location.pathname === "/join" ? (
    <Join />
  ) : (
    <Administrator>
      <Dashboard />
    </Administrator>
  ),
);
