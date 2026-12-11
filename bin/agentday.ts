#!/usr/bin/env bun
import { Database } from "bun:sqlite";
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  realpathSync,
  renameSync,
  openSync,
  closeSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { evidenceIndex } from "../src/project-discovery";
import { shellArgument } from "../src/setup-prompt";
const app = resolve(import.meta.dir, ".."),
  cli = join(app, "bin/agentday.ts");
const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    project: { type: "string" },
    client: { type: "string" },
    name: { type: "string" },
    open: { type: "boolean" },
  },
});
const command = positionals[0] ?? "help";
const root = realpathSync(values.project ?? process.cwd()),
  hash = (v: string) =>
    createHash("sha256").update(v).digest("hex").slice(0, 20);
const base =
    process.env.AGENTDAY_STATE_DIR || join(homedir(), ".local/share/agentday"),
  state = join(base, "projects", hash(root)),
  local = join(root, ".agentday");
const officeFile = join(state, "office.json"),
  utf = (p: string) => readFileSync(p, "utf8");
const cfgClient =
  values.client ?? (process.env.CLAUDECODE === "1" ? "claude" : "codex");
const id =
  process.env.AGENTDAY_EMPLOYEE_ID ||
  process.env.CODEX_THREAD_ID ||
  process.env.CLAUDE_CODE_SESSION_ID ||
  values.name;
const badgeFile = id ? join(state, "employees", hash(id), "badge") : undefined;
const atomic = (path: string, value: string) => {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temp = path + "." + randomUUID() + ".tmp";
  writeFileSync(temp, value, { mode: 0o600, flag: "wx" });
  renameSync(temp, path);
};
type Office = { office: string; human: number; employee: number };
const url = (port: number) => "http://127.0.0.1:" + port;
async function running(o: Office) {
  const ok = async (port: number, listener: string) => {
    try {
      const r = await fetch(url(port) + "/api/office-id", {
        signal: AbortSignal.timeout(700),
      });
      const d = await r.json();
      return d.office === o.office && d.listener === listener;
    } catch {
      return false;
    }
  };
  return (
    await Promise.all([ok(o.human, "human"), ok(o.employee, "employee")])
  ).every(Boolean);
}
async function ensureOffice() {
  mkdirSync(state, { recursive: true, mode: 0o700 });
  if (existsSync(officeFile)) {
    const saved = JSON.parse(utf(officeFile));
    if (await running(saved)) return saved as Office;
  }
  // The OS releases the SQLite write lock if a launcher exits during startup.
  const lock = new Database(join(state, "launcher.sqlite"), { create: true });
  try {
    lock.exec("PRAGMA busy_timeout=45000; BEGIN IMMEDIATE");
    const previous: Office | null = existsSync(officeFile)
      ? JSON.parse(utf(officeFile))
      : null;
    if (previous && (await running(previous))) return previous;
    const reserve = () =>
      Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch: () => new Response(),
      });
    for (let attempt = 0; attempt < 5; attempt++) {
      let o = previous;
      if (!o || attempt) {
        const a = reserve(),
          b = reserve();
        o = {
          office: previous?.office ?? randomUUID(),
          human: a.port!,
          employee: b.port!,
        };
        await Promise.all([a.stop(true), b.stop(true)]);
      }
      const fd = openSync(join(state, "server.log"), "a", 0o600);
      const child = spawn(process.execPath, [join(app, "src/server.ts")], {
        cwd: app,
        detached: true,
        stdio: ["ignore", fd, fd],
        env: {
          ...process.env,
          HR_PORT: String(o.human),
          HR_AGENT_PORT: String(o.employee),
          HR_DATA_DIR: state,
          AGENTDAY_PROJECT_NAME: basename(root),
          AGENTDAY_PROJECT_ROOT: root,
          AGENTDAY_OFFICE_ID: o.office,
        },
      });
      closeSync(fd);
      child.unref();
      for (let i = 0; i < 160 && child.exitCode === null; i++) {
        if (await running(o)) {
          atomic(officeFile, JSON.stringify(o));
          return o;
        }
        await Bun.sleep(85);
      }
      if (child.exitCode === null) child.kill();
    }
    throw Error(
      "Project office could not start. See " + join(state, "server.log"),
    );
  } finally {
    lock.close();
  }
}
function installClient() {
  if (!["codex", "claude"].includes(cfgClient))
    throw Error("Choose --client codex or --client claude.");
  const args = [cli, "bridge", "--project", root],
    bun = process.execPath;
  if (cfgClient === "codex") {
    const file = join(root, ".codex/config.toml"),
      old = existsSync(file) ? utf(file) : "",
      config = Bun.TOML.parse(old) as any,
      prior = config.mcp_servers?.agentday;
    if (
      prior &&
      (prior.command !== bun ||
        JSON.stringify(prior.args) !== JSON.stringify(args))
    )
      throw Error(
        "This project already has a different agentday MCP entry in " + file,
      );
    if (!prior)
      atomic(
        file,
        old +
          "\n[mcp_servers.agentday]\ncommand = " +
          JSON.stringify(bun) +
          "\nargs = " +
          JSON.stringify(args) +
          '\nenv_vars = ["CODEX_THREAD_ID", "CODEX_SESSION_ID", "AGENTDAY_EMPLOYEE_ID", "AGENTDAY_TRACE_FILE", "AGENT_HR_TOKEN", "AGENTDAY_STATE_DIR"]\n',
      );
  } else {
    const file = join(root, ".mcp.json"),
      config = existsSync(file) ? JSON.parse(utf(file)) : {};
    config.mcpServers ??= {};
    const prior = config.mcpServers.agentday;
    if (
      prior &&
      (prior.command !== bun ||
        JSON.stringify(prior.args) !== JSON.stringify(args))
    )
      throw Error(
        "The project already has a different agentday MCP entry in " + file,
      );
    if (!prior) {
      config.mcpServers.agentday = { command: bun, args };
      atomic(file, JSON.stringify(config, null, 2) + "\n");
    }
  }
  const skill = join(
    root,
    cfgClient === "codex" ? ".agents" : ".claude",
    "skills/agent-hr",
  );
  for (const f of ["SKILL.md", "references/project-setup.md"]) {
    if (!existsSync(join(skill, f)))
      atomic(join(skill, f), utf(join(app, "skills/agent-hr", f)));
  }
}
async function main() {
  if (
    ![
      "setup",
      "verify",
      "submit",
      "open",
      "bridge",
      "call",
      "history",
      "stop",
    ].includes(command)
  ) {
    console.log(
      "bun bin/agentday.ts setup|verify|submit|open|bridge|call|history|stop [--project PATH] [--name NAME] [--client codex|claude]",
    );
    return;
  }
  if (
    Object.keys(JSON.parse(utf(join(app, "package.json"))).dependencies).some(
      (dep) => !existsSync(join(app, "node_modules", dep, "package.json")),
    )
  ) {
    const r = spawnSync(process.execPath, ["install", "--frozen-lockfile"], {
      cwd: app,
      stdio: ["ignore", 2, 2],
    });
    if (r.status !== 0)
      throw Error("AgentDay dependencies could not be installed.");
  }
  if (command === "history") {
    const { recentProjectThreads, captureTrace } =
      await import("../src/capture");
    if (positionals[1]) {
      if (!/^[a-f0-9-]{36}$/i.test(positionals[1]))
        throw Error("Supply a project thread ID.");
      const trace = captureTrace({
        ...process.env,
        CODEX_THREAD_ID: positionals[1],
        AGENTDAY_TRACE_FILE: undefined,
        AGENTDAY_PROJECT_ROOT: root,
      });
      console.log(JSON.stringify(trace, null, 2));
    } else console.log(JSON.stringify(recentProjectThreads(root), null, 2));
    return;
  }
  if (command === "stop") {
    if (!existsSync(officeFile)) {
      console.log("No project office has been started.");
      return;
    }
    const saved: Office = JSON.parse(utf(officeFile));
    if (await running(saved)) {
      const info = await (
        await fetch(url(saved.human) + "/api/office-id")
      ).json();
      if (info.office !== saved.office || !Number.isInteger(info.pid))
        throw Error("Cannot verify office process identity.");
      process.kill(info.pid, "SIGTERM");
    }
    console.log("Project office stopped. Its records are saved.");
    return;
  }
  if (command === "setup") installClient();
  else if (!existsSync(local) && !existsSync(officeFile))
    throw Error("Run AgentDay setup in this project first.");
  const o = await ensureOffice(),
    endpoint = url(o.employee) + "/mcp";
  Object.assign(process.env, {
    HR_ENDPOINT: endpoint,
    AGENTDAY_PROJECT_ROOT: root,
  });
  if (badgeFile) process.env.AGENTDAY_BADGE_FILE = badgeFile;
  if (command === "bridge") {
    await import("../src/bridge");
    return;
  }
  const cmd = "bun " + shellArgument(cli),
    review = url(o.human) + "/#employee-manual";
  const openReview = () => {
    const key = utf(join(state, "admin.key")).trim();
    const target =
      url(o.human) +
      "/#admin=" +
      encodeURIComponent(key) +
      "&view=employee-manual";
    const p = spawnSync(process.platform === "darwin" ? "open" : "xdg-open", [
      target,
    ]);
    if (p.status !== 0) throw Error("Could not open the local browser.");
  };
  if (command === "open") {
    openReview();
    return;
  }
  if (command === "setup") {
    const { proposalSchema } = await import("../src/project-manual"),
      { z } = await import("zod");
    atomic(join(local, "evidence-index.md"), evidenceIndex(root));
    atomic(
      join(local, "proposal.schema.json"),
      JSON.stringify(z.toJSONSchema(proposalSchema), null, 2),
    );
    atomic(
      join(local, "SETUP.md"),
      utf(join(app, "skills/agent-hr/references/project-setup.md")) +
        "\n## This office\n\nReview: " +
        review +
        "\n\nFrom the project root run:\n\n" +
        ["history", "submit --open", "verify", "open"]
          .map((c) => "- `" + cmd + " " + c + "`")
          .join("\n") +
        "\n",
    );
  }
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js"),
    { StdioClientTransport } =
      await import("@modelcontextprotocol/sdk/client/stdio.js");
  const client = new Client({ name: "agentday-project-setup", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(app, "src/bridge.ts")],
    env: Object.fromEntries(
      Object.entries(process.env).filter(
        (x): x is [string, string] => x[1] !== undefined,
      ),
    ),
  });
  try {
    await client.connect(transport);
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const r = await client.callTool({ name, arguments: args });
      const t = (r.content as { text: string }[])[0].text;
      if (r.isError) throw Error(t);
      return JSON.parse(t);
    };
    let names = (await client.listTools()).tools.map((t) => t.name);
    if (names.includes("register_employee") && id && badgeFile) {
      const receipt = join(dirname(badgeFile), "registration.json");
      mkdirSync(dirname(receipt), { recursive: true, mode: 0o700 });
      try {
        writeFileSync(
          receipt,
          JSON.stringify({
            name: values.name || "Employee-" + hash(id).slice(0, 8),
            team: basename(root).slice(0, 80),
            registrationKey: randomUUID(),
          }),
          { flag: "wx", mode: 0o600 },
        );
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      }
      await call("register_employee", JSON.parse(utf(receipt)));
      names = (await client.listTools()).tools.map((t) => t.name);
    }
    if (command === "call") {
      if (!positionals[1])
        throw Error("Supply a tool name and an optional JSON object.");
      console.log(
        JSON.stringify(
          await call(positionals[1], JSON.parse(positionals[2] || "{}")),
          null,
          2,
        ),
      );
      return;
    }
    if (command === "submit") {
      if (!names.includes("propose_project_manual"))
        throw Error(
          "Choose your employee name with --name or use your enrolled project MCP.",
        );
      const d = await call("propose_project_manual", {
        proposal: JSON.parse(utf(join(local, "proposal.json"))),
      });
      console.log(
        "Draft " +
          d.id +
          " · " +
          d.state +
          "\nHuman review: " +
          review +
          "\nOpen a signed-in local review: " +
          cmd +
          " open",
      );
      if (values.open) openReview();
      return;
    }
    if (
      !names.includes("report_incident") &&
      !names.includes("register_employee")
    )
      throw Error("The office did not advertise its employee tools.");
    const briefing = names.includes("my_briefing")
      ? await call("my_briefing")
      : null;
    console.log(
      "Project office: " +
        basename(root) +
        "\nHuman review: " +
        review +
        "\nEmployee MCP: " +
        endpoint +
        "\nVerified: " +
        (briefing
          ? briefing.agent +
            " · " +
            briefing.badge +
            " · report_incident available"
          : "registration available; choose a name with --name, or register in MCP") +
        ".\n" +
        (command === "setup"
          ? "Continue with .agentday/SETUP.md and submit the evidence-based draft. "
          : "") +
        "Open the signed-in review with " +
        cmd +
        " open.",
    );
  } finally {
    await client.close();
  }
}
try {
  await main();
} catch (e) {
  console.error("AgentDay:", e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
}
