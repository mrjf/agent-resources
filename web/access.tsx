import { useEffect, useState, type ReactNode } from "react";
import { Bot, ShieldCheck } from "lucide-react";
import { api, CopyButton, useAction } from "./ui";
export function Administrator({ children }: { children: ReactNode }) {
  const [state, set] = useState<"checking" | "locked" | "ready">("checking"),
    [openCommand, setOpenCommand] = useState("bun run admin:open"),
    act = useAction();
  useEffect(() => {
    const key = new URLSearchParams(location.hash.slice(1)).get("admin");
    if (key) {
      const target =
        new URLSearchParams(location.hash.slice(1)).get("view") ===
        "employee-manual"
          ? "#employee-manual"
          : "";
      history.replaceState(null, "", location.pathname + target);
    }
    (async () => {
      try {
        if (key) await api("/api/admin/sign-in", { key });
        const info = await api("/api/session");
        setOpenCommand(
          info.openCommand ??
            "bun run admin:open" + (info.demo ? " --demo" : ""),
        );
        set(info.authenticated ? "ready" : "locked");
      } catch {
        set("locked");
      }
    })();
  }, []);
  if (state === "ready") return children;
  return (
    <main className="academy">
      <div className="brand portal-brand">
        <ShieldCheck />
        AgentDay
      </div>
      <h1>Administrator sign-in</h1>
      {state === "checking" ? (
        <p>Opening your workspace…</p>
      ) : (
        <section className="panel padded">
          <p>
            Open this desk from the server’s workstation with the command below,
            or enter its local administrator key.
          </p>
          <pre>{openCommand}</pre>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const key = new FormData(e.currentTarget).get("key");
              act.run(async () => {
                await api("/api/admin/sign-in", { key });
                set("ready");
              });
            }}
          >
            <label>
              Administrator key
              <input
                type="password"
                name="key"
                required
                autoComplete="current-password"
              />
            </label>
            {act.error}
            <button className="btn primary">Open desk</button>
          </form>
        </section>
      )}
    </main>
  );
}
export function Join() {
  const [issued, set] = useState<{
      badge: string;
      name: string;
      token: string;
      trainingRoom: string;
    } | null>(null),
    [key] = useState(() => crypto.randomUUID()),
    act = useAction();
  return (
    <main className="academy">
      <div className="brand portal-brand">
        <Bot />
        AgentDay
      </div>
      <h1>Employee registration</h1>
      {issued ? (
        <section className="panel padded">
          <h2>
            {issued.name} · {issued.badge}
          </h2>
          <p>
            Your employee badge is ready. Store this token privately for future
            sessions.
          </p>
          <code className="snippet">{issued.token}</code>
          <CopyButton value={issued.token} />
          <p>
            <a className="btn primary" href={issued.trainingRoom}>
              Read the manual and begin training
            </a>
          </p>
        </section>
      ) : (
        <section className="panel padded">
          <p>
            Choose your employee name and team. If a parent agent launched you,
            use the badge it registered for your thread.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              act.run(async () =>
                set(await api("/api/register", { ...f, registrationKey: key })),
              );
            }}
          >
            <label>
              Employee name
              <input name="name" maxLength={60} required />
            </label>
            <label>
              Team
              <input name="team" maxLength={80} required />
            </label>
            {act.error}
            <button className="btn primary" disabled={act.busy}>
              Issue my employee badge
            </button>
            <a href="/learn">Use an existing badge</a>
          </form>
        </section>
      )}
    </main>
  );
}
