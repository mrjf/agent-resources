import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Clapperboard,
  Inbox,
  PanelsTopLeft,
  Search,
} from "lucide-react";
import { Dialog, type Data } from "./ui";

export function WorkspaceSearch({
  d,
  pages,
  close,
  go,
  openCase,
}: {
  d: Data;
  pages: string[];
  close: () => void;
  go: (page: string) => void;
  openCase: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const entries = useMemo(
    () => [
      ...pages.map((title) => ({
        title,
        detail: "Page",
        icon: PanelsTopLeft,
        run: () => go(title),
      })),
      ...d.cases.map((c) => ({
        title: c.subject,
        detail: "HR-" + String(c.id).padStart(4, "0") + " · " + c.category,
        icon: Inbox,
        run: () => openCase(c.id),
      })),
      ...d.revision.docs.map((p) => ({
        title: p.title,
        detail: p.id + " · Manual",
        icon: BookOpen,
        run: () => {
          location.hash = "employee-manual/" + p.id;
        },
      })),
      ...d.lessons.map((l) => ({
        title: l.title,
        detail: l.id + " · Training",
        icon: Clapperboard,
        run: () => {
          location.hash = "training-room/" + l.id;
        },
      })),
    ],
    [d, pages, go, openCase],
  );
  const results = entries
    .filter((e) =>
      (e.title + " " + e.detail)
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
    )
    .slice(0, 10);
  return (
    <Dialog title="Search workspace" onClose={close}>
      <label className="workspace-find">
        <Search size={18} />
        <input
          autoFocus
          type="search"
          placeholder="Search cases, policies, lessons or pages"
          aria-label="Search workspace records"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="quick-results">
        {results.map((e) => (
          <button
            key={e.detail + e.title}
            onClick={() => {
              close();
              e.run();
            }}
          >
            <e.icon size={16} />
            <span>
              <b>{e.title}</b>
              <small>{e.detail}</small>
            </span>
            <ArrowUpRight size={14} />
          </button>
        ))}
        {!results.length && <p className="padded">No matches for “{query}”.</p>}
      </div>
    </Dialog>
  );
}
