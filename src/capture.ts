// Only the employee-side bridge opens host files. The server accepts visible events, never filesystem paths.
import {
  existsSync,
  readFileSync,
  realpathSync,
  openSync,
  readSync,
  closeSync,
} from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { missingTrace, redact, traceEvent, type Trace } from "./trace";
type Json = Record<string, any>;
function visibleText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value))
    return value
      .flatMap((v) =>
        typeof v === "object" &&
        v &&
        ["input_text", "output_text", "text"].includes(v.type) &&
        typeof v.text === "string"
          ? [v.text]
          : [],
      )
      .join("\n");
  return "";
}
function attachments(
  value: unknown,
): NonNullable<Trace["events"][number]["attachments"]> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((c) => {
    if (
      !c ||
      ![
        "image",
        "input_image",
        "output_image",
        "document",
        "input_file",
        "file",
      ].includes(c.type)
    )
      return [];
    const raw =
      typeof c.image_url === "string"
        ? c.image_url
        : c.image_url?.url || c.file_id || c.file_url || c.source?.url;
    const ref =
      raw ||
      (c.source?.type === "base64" && c.source.data
        ? "data:" + c.source.media_type + ";base64," + c.source.data
        : undefined) ||
      (c.data && c.mimeType
        ? "data:" + c.mimeType + ";base64," + c.data
        : undefined);
    if (typeof ref !== "string") return [];
    return [
      {
        type: c.type.includes("image") ? ("image" as const) : ("file" as const),
        reference: ref.startsWith("data:") ? ref : redact(ref),
        name: c.filename || undefined,
      },
    ];
  });
}
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
function codexSource(id: string, env: NodeJS.ProcessEnv) {
  if (!uuid.test(id)) return;
  const root = join(env.CODEX_HOME || join(homedir(), ".codex"), "sessions");
  if (existsSync(root))
    for (const f of new Bun.Glob(
      "*/*/*/rollout-*-" + id + ".jsonl{,.zst}",
    ).scanSync({ cwd: root }))
      return join(root, f);
}
export function recentProjectThreads(root: string, env = process.env) {
  const dir = join(env.CODEX_HOME || join(homedir(), ".codex"), "sessions"),
    rows: { id: string; date: string }[] = [];
  if (!existsSync(dir)) return rows;
  const recent = [
    ...new Bun.Glob("*/*/*/rollout-*.jsonl").scanSync({ cwd: dir }),
  ]
    .sort()
    .reverse()
    .slice(0, 600);
  for (const file of recent) {
    let fd: number | undefined;
    try {
      fd = openSync(join(dir, file), "r");
      const buf = Buffer.alloc(8192),
        n = readSync(fd, buf, 0, buf.length, 0),
        head = buf.subarray(0, n).toString().split("\n")[0]!;
      // Some hosts store lengthy environment metadata on this first line. Only inspect its ID and working directory.
      const value = (key: string) => {
        const m = head.match(
          new RegExp('"' + key + '"\\s*:\\s*("(?:\\\\.|[^"\\\\])*")'),
        );
        return m ? JSON.parse(m[1]!) : null;
      };
      const cwd = value("cwd"),
        id = value("id");
      if (cwd && id && uuid.test(id) && realpathSync(cwd) === root)
        rows.push({ id, date: file.slice(0, 10).replaceAll("/", "-") });
    } catch {
    } finally {
      if (fd !== undefined) closeSync(fd);
    }
    if (rows.length >= 24) break;
  }
  return rows;
}
function workspace(root?: string) {
  if (!root) return;
  const git = (args: string[]) =>
    spawnSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      timeout: 1800,
    }).stdout?.trim();
  const revision = git(["rev-parse", "--verify", "HEAD"]);
  if (!revision) return;
  return {
    revision,
    branch: git(["branch", "--show-current"]) || "detached HEAD",
  };
}
export function captureTrace(env = process.env): Trace {
  const id =
      env.CODEX_THREAD_ID ||
      env.CODEX_SESSION_ID ||
      env.CLAUDE_CODE_SESSION_ID ||
      "",
    explicit = env.AGENTDAY_TRACE_FILE,
    claude =
      uuid.test(id) && env.AGENTDAY_PROJECT_ROOT
        ? join(
            env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"),
            "projects",
            env.AGENTDAY_PROJECT_ROOT.replace(/[^a-zA-Z0-9]/g, "-"),
            id + ".jsonl",
          )
        : "",
    path =
      explicit ||
      codexSource(id, env) ||
      (claude && existsSync(claude) ? claude : undefined),
    thread = id || "Configured thread export";
  if (!path)
    return missingTrace(
      "No current host transcript was found. Supply visible events, or configure AGENTDAY_TRACE_FILE for this employee.",
      thread,
    );
  try {
    const raw = path.endsWith(".zst")
        ? Buffer.from(Bun.zstdDecompressSync(readFileSync(path))).toString()
        : readFileSync(path, "utf8"),
      events: Trace["events"] = [],
      gaps = new Set<string>();
    let hostId = thread,
      meta = false,
      compact = false,
      claudeLog = false;
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      let row: Json;
      try {
        row = JSON.parse(line);
      } catch {
        gaps.add("An incomplete JSONL record was skipped.");
        continue;
      }
      if (explicit && row.kind) {
        const parsed = traceEvent.safeParse(row);
        if (parsed.success)
          events.push({ ...parsed.data, text: redact(parsed.data.text) });
        else gaps.add("An unsupported exported event was skipped.");
        continue;
      }
      if (
        ["user", "assistant"].includes(row.type) &&
        row.message &&
        row.sessionId
      ) {
        if (
          !explicit &&
          (row.sessionId !== id ||
            !row.cwd ||
            realpathSync(row.cwd) !== realpathSync(env.AGENTDAY_PROJECT_ROOT!))
        )
          return missingTrace(
            "The host export does not match this project and thread.",
            thread,
          );
        claudeLog = true;
        hostId = row.sessionId;
        if (row.isMeta) continue;
        const parts =
          typeof row.message.content === "string"
            ? [{ type: "text", text: row.message.content }]
            : row.message.content || [];
        for (const c of parts) {
          const base = { at: row.timestamp, id: row.uuid };
          if (c.type === "text")
            events.push({ ...base, kind: row.type, text: redact(c.text) });
          if (c.type === "tool_use")
            events.push({
              ...base,
              kind: "tool call",
              tool: c.name,
              callId: c.id,
              text: redact(JSON.stringify(c.input)),
            });
          if (c.type === "tool_result")
            events.push({
              ...base,
              kind: "tool result",
              callId: c.tool_use_id,
              text: redact(visibleText(c.content)),
              attachments: attachments(c.content),
            });
          if (["image", "document"].includes(c.type)) {
            const files = attachments([c]);
            if (files.length)
              events.push({
                ...base,
                kind: row.type,
                text: "",
                attachments: files,
              });
            else
              gaps.add(
                "The host did not supply a readable attachment reference.",
              );
          }
        }
        continue;
      }
      const p = row.payload || {};
      if (row.type === "session_meta") {
        meta = true;
        hostId = String(p.id || thread);
        if (
          !explicit &&
          (p.id !== id ||
            (env.AGENTDAY_PROJECT_ROOT &&
              realpathSync(p.cwd) !== realpathSync(env.AGENTDAY_PROJECT_ROOT)))
        )
          return missingTrace(
            "The host thread belongs to a different project or identity.",
            thread,
          );
        continue;
      }
      if (p.type === "agent_message") {
        gaps.add(
          "Host-specific inter-agent messages were omitted; registered child threads can be attached separately.",
        );
        continue;
      }
      if (row.type === "compacted") {
        compact = true;
        continue;
      }
      if (
        row.type !== "response_item" ||
        ["analysis", "summary"].includes(p.channel) ||
        ["analysis", "summary"].includes(p.phase)
      )
        continue;
      const base = {
        at: row.timestamp,
        id: p.id,
        callId: p.call_id,
        tool: p.name,
      };
      const files = attachments(p.content ?? p.output);
      let kind: Trace["events"][number]["kind"], text: string;
      if (p.type === "message" && ["user", "assistant"].includes(p.role)) {
        kind = p.role;
        text = visibleText(p.content);
        if (!text && !files.length) {
          gaps.add("A non-text message attachment was omitted.");
          continue;
        }
      } else if (["function_call", "custom_tool_call"].includes(p.type)) {
        kind = "tool call";
        text = visibleText(p.arguments ?? p.input);
      } else if (
        ["function_call_output", "custom_tool_call_output"].includes(p.type)
      ) {
        kind = "tool result";
        text = visibleText(p.output);
        if (!text && !files.length && typeof p.output !== "string")
          gaps.add("A non-text tool result was omitted.");
      } else continue;
      events.push({
        ...base,
        kind,
        text: redact(text),
        ...(files.length ? { attachments: files } : {}),
      });
    }
    if (compact)
      gaps.add(
        "The host recorded a context compaction. Earlier events are included where present in this file.",
      );
    if (!explicit && !meta && !claudeLog)
      return missingTrace(
        "The host export lacks verifiable project metadata.",
        thread,
      );
    if (!events.length)
      return missingTrace(
        "The configured source contained no supported visible events.",
        hostId,
      );
    return {
      thread: hostId,
      workspace: workspace(env.AGENTDAY_PROJECT_ROOT),
      source: meta
        ? "Codex thread"
        : claudeLog
          ? "Claude Code thread"
          : "Configured JSONL export",
      coverage: gaps.size ? "Partial" : "Captured through report",
      gap: [...gaps].join(" "),
      events,
    };
  } catch {
    return missingTrace(
      "The employee bridge could not read this thread export.",
      thread,
    );
  }
}
