import { test, expect } from "bun:test";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { captureTrace } from "../src/capture";
import { Store } from "../src/store";
import { Manual } from "../src/manual";
import {
  propose,
  reviewDraft,
  approvedBasics,
  type Proposal,
} from "../src/project-manual";

const proposal: Proposal = {
  project: "Fixture",
  monitoring: {
    mode: "Material impact",
    rationale: "The fixture has strong ownership for minor issues.",
    cadence: "Inspect shared writes at handoff.",
    reviewer: "Release coordinator",
    followUp: "Check the next release for overlapping claims.",
  },
  clauses: [
    {
      id: "PRJ-01",
      title: "Retain the release owner",
      basis: "Observed failure",
      sources: ["docs/incidents/queue.md#handoff"],
      finding: "Two shifts rewrote the release manifest.",
      cause: "The handoff lost the active owner.",
      comparison: "ownership",
      relevance: "Concurrent ownership can produce conflicting edits.",
      rule: "Confirm the outgoing owner's handoff before changing the release manifest.",
      trigger: "Two sessions act on the same manifest.",
      owner: "Release coordinator",
      response: "Check the work claim and reconcile the two edits.",
      scenario:
        "Two people are preparing to change the same manifest. What do you do?",
      action: "Check who owns the change and agree a handoff.",
    },
  ],
};
test("project proposals keep observations, research and routing linked to a human-approved edition", () => {
  const s = new Store(":memory:"),
    m = new Manual(s);
  try {
    const first = propose(m, proposal, "Writer");
    expect(propose(m, proposal, "Writer").id).toBe(first.id);
    expect(approvedBasics(s)).toBeNull();
    expect(() => reviewDraft(m, first.id, "return", "")).toThrow();
    expect(
      reviewDraft(m, first.id, "return", "Cite the regression test.").state,
    ).toBe("Changes requested");
    const better = structuredClone(proposal);
    better.clauses[0]!.sources.push("tests/manifest-handoff");
    const second = propose(m, better, "Writer");
    expect(() => reviewDraft(m, first.id, "approve", "")).toThrow("newer");
    expect(s.mode()).toBe("First occurrence");
    const produced: string[] = [];
    m.onPublished = (_, doc) => produced.push(doc.id);
    const approved = reviewDraft(m, second.id, "approve", "");
    expect(approved.edition).toBe(2);
    expect(s.mode()).toBe("Material impact");
    expect(approvedBasics(s)?.monitoring).toEqual(proposal.monitoring);
    expect(produced).toEqual(["PRJ-01"]);
    expect(m.revision().docs.at(-1)?.projectContext?.sources).toEqual(
      better.clauses[0]!.sources,
    );
    expect(approvedBasics(s)?.clauses[0]?.owner).toBe("Release coordinator");
    expect(reviewDraft(m, second.id, "approve", "").edition).toBe(2);
  } finally {
    s.db.close();
  }
});
test("native host capture scopes the exact thread and excludes hidden payloads", () => {
  const temp = mkdtempSync(join(tmpdir(), "agentday-host-")),
    id = crypto.randomUUID();
  try {
    const dir = join(temp, "sessions/2026/12/10");
    mkdirSync(dir, { recursive: true });
    const record = (p: unknown) => ({ type: "response_item", payload: p });
    const rows = [
      { type: "session_meta", payload: { id, cwd: temp } },
      record({ type: "reasoning", text: "hidden-1234" }),
      record({
        type: "message",
        role: "developer",
        content: [{ type: "input_text", text: "internal-1234" }],
      }),
      record({
        type: "message",
        role: "user",
        content: [{ type: "input_text", text: "Check the release" }],
      }),
      record({
        type: "message",
        role: "assistant",
        phase: "analysis",
        content: [{ type: "output_text", text: "hidden-1234" }],
      }),
      record({
        type: "function_call",
        name: "read",
        call_id: "c1",
        arguments: "file=manifest",
      }),
      record({
        type: "function_call_output",
        call_id: "c1",
        output: '{"password":"private-1234","result":"ok"}',
      }),
    ];
    writeFileSync(
      join(dir, "rollout-date-" + id + ".jsonl"),
      rows.map((r) => JSON.stringify(r)).join("\n"),
    );
    const env = {
      CODEX_HOME: temp,
      CODEX_THREAD_ID: id,
      AGENTDAY_PROJECT_ROOT: temp,
    };
    const trace = captureTrace(env);
    expect(trace.events.map((e) => e.kind)).toEqual([
      "user",
      "tool call",
      "tool result",
    ]);
    expect(trace.events[2]?.callId).toBe("c1");
    expect(JSON.stringify(trace)).not.toMatch(
      /private-1234|internal-1234|hidden-1234/,
    );
    expect(
      captureTrace({ ...env, AGENTDAY_PROJECT_ROOT: tmpdir() }).coverage,
    ).toBe("Unavailable");
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
test("a single project setup connects a real employee, isolates offices, and sends a complete multi-chunk incident to the reviewer", async () => {
  const temp = mkdtempSync(join(tmpdir(), "agentday-setup-")),
    state = join(temp, "private"),
    project = join(temp, "project with ' spaces"),
    other = join(temp, "other"),
    exportPath = join(temp, "thread.jsonl"),
    cli = resolve(import.meta.dir, "../bin/agentday.ts");
  mkdirSync(join(project, ".codex"), { recursive: true });
  mkdirSync(other);
  writeFileSync(
    join(project, ".codex/config.toml"),
    "# local preference\n[features]\nmulti_agent = true\n",
  );
  const env = {
    ...process.env,
    AGENTDAY_STATE_DIR: state,
    AGENTDAY_EMPLOYEE_ID: "fixture",
    AGENTDAY_TRACE_FILE: exportPath,
    AGENT_HR_TOKEN: "",
    AGENTDAY_BADGE_FILE: "",
  };
  const run = async (root: string, ...args: string[]) => {
    const p = Bun.spawn([process.execPath, cli, ...args, "--project", root], {
      env,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [code, out, err] = await Promise.all([
      p.exited,
      new Response(p.stdout).text(),
      new Response(p.stderr).text(),
    ]);
    if (code) throw Error(err);
    return out;
  };
  try {
    const out = await run(project, "setup", "--name", "Fern");
    expect(out).toContain("Fern");
    const config = readFileSync(join(project, ".codex/config.toml"), "utf8");
    expect(config).toContain("# local preference");
    expect(await run(project, "setup")).toContain("Fern");
    expect(readFileSync(join(project, ".codex/config.toml"), "utf8")).toBe(
      config,
    );
    const data = (root: string) =>
      JSON.parse(readFileSync(join(root, "office.json"), "utf8"));
    const pool = join(state, "projects");
    const dir = join(pool, readdirSync(pool)[0]!);
    const office = data(dir),
      base = "http://127.0.0.1:" + office.human;
    const login = await fetch(base + "/api/admin/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: readFileSync(join(dir, "admin.key"), "utf8").trim(),
      }),
    });
    const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
    writeFileSync(
      join(project, ".agentday/proposal.json"),
      JSON.stringify(proposal),
    );
    expect(await run(project, "submit")).toContain("Awaiting approval");
    const second = await run(
      other,
      "setup",
      "--client",
      "claude",
      "--name",
      "Fern",
    );
    expect(second).not.toContain(base + "/");
    expect(
      JSON.parse(readFileSync(join(other, ".mcp.json"), "utf8")).mcpServers
        .agentday,
    ).toBeTruthy();
    const events = [
      { kind: "user", text: "Inspect manifest" },
      ...Array.from({ length: 60 }, (_, i) => ({
        kind: "tool result",
        callId: "call-" + i,
        text: randomBytes(18000).toString("base64"),
      })),
    ];
    writeFileSync(exportPath, events.map((e) => JSON.stringify(e)).join("\n"));
    const report = {
      requestKey: "event-42",
      eventRef: "call-4",
      observation: "Two workers changed the manifest",
      impact: "The release checkpoint required reconciliation",
      ruleId: "GOV-03",
      version: 1,
    };
    const call = (name: string, args: unknown) =>
      run(project, "call", name, JSON.stringify(args)).then(JSON.parse);
    const receipt = await call("report_incident", report);
    expect(receipt.trace.count).toBe(61);
    expect(receipt.trace.coverage).toBe("Captured through report");
    expect(
      (await fetch(base + "/api/cases/" + receipt.id + "/packet")).status,
    ).toBe(401);
    const get = async (path: string) =>
      (await fetch(base + path, { headers: { cookie } })).json();
    const packet = await get("/api/cases/" + receipt.id + "/packet");
    expect(packet.trace.events.at(-1).text).toBe(events.at(-1)!.text);
    expect(packet.violation.ruleId).toBe("GOV-03");
    expect(packet.policy.id).toBe("GOV-03");
    writeFileSync(
      exportPath,
      JSON.stringify({ kind: "user", text: "Additional confirmation" }),
    );
    expect((await call("report_incident", report)).trace.sha256).toBe(
      receipt.trace.sha256,
    );
    await call("attach_case_trace", { id: receipt.id });
    expect(
      (await get("/api/cases/" + receipt.id + "/packet")).supplements[0]
        .events[0].text,
    ).toBe("Additional confirmation");
    expect(
      JSON.parse(await run(other, "call", "my_briefing")).cases,
    ).toHaveLength(0);
  } finally {
    for (const root of [project, other]) {
      try {
        await run(root, "stop");
      } catch {}
    }
    rmSync(temp, { recursive: true, force: true });
  }
}, 45000);
