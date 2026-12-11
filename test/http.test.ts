import { checkpoint } from "../src/checkpoints";
import { units } from "../src/workshops";
import { policySchema } from "../src/manual";
import policies from "../policies/handbook.json";
import handbook from "../policies/workshops.json";
import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

test("real MCP employee and HR officer exchange cases and training with the human API", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "agentday-http-"));
  const reserve = () =>
    Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() });
  const a = reserve(),
    b = reserve(),
    admin = String(a.port),
    agent = String(b.port);
  await Promise.all([a.stop(true), b.stop(true)]);
  const home = "http://127.0.0.1:" + admin,
    employee = "http://127.0.0.1:" + agent;
  const proc = Bun.spawn([process.execPath, "src/server.ts"], {
    cwd: join(import.meta.dir, ".."),
    env: {
      ...process.env,
      HR_DATA_DIR: tmp,
      HR_PORT: admin,
      HR_AGENT_PORT: agent,
    },
    stdout: "ignore",
    stderr: "inherit",
  });
  const clients: Client[] = [];
  let cookie = "";
  const post = async (path: string, body: unknown) => {
    const r = await fetch(home + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    expect(r.ok).toBe(true);
    return r.json();
  };
  async function connect(name: string, head = false) {
    const bootstrap = new Client({ name: "registration", version: "1" });
    await bootstrap.connect(
      new StreamableHTTPClientTransport(new URL(employee + "/mcp")),
    );
    expect((await bootstrap.listTools()).tools.map((t) => t.name)).toEqual([
      "register_employee",
    ]);
    const result = await bootstrap.callTool({
      name: "register_employee",
      arguments: {
        name,
        team: "Test office",
        registrationKey: crypto.randomUUID(),
      },
    });
    const badge = JSON.parse((result.content as { text: string }[])[0].text);
    expect(badge.role).toBe("Employee");
    await bootstrap.close();
    if (head) await post("/api/appoint", { agentId: badge.id });
    const c = new Client({ name, version: "1" });
    await c.connect(
      new StreamableHTTPClientTransport(new URL(employee + "/mcp"), {
        requestInit: { headers: { Authorization: "Bearer " + badge.token } },
      }),
    );
    clients.push(c);
    async function call(name: string, args: Record<string, unknown> = {}) {
      const result = await c.callTool({ name, arguments: args });
      const item = (result.content as any[])[0];
      if (result.isError) throw Error(item.text);
      return JSON.parse(item.text);
    }
    return { badge, c, call };
  }
  try {
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      try {
        ready = (await fetch(home + "/api/session")).ok;
      } catch {
        await Bun.sleep(40);
      }
    }
    expect(ready).toBe(true);
    expect((await fetch(home + "/api/desk")).status).toBe(401);
    expect(
      (
        await fetch(home + "/api/appoint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agentId: 1 }),
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await fetch(employee + "/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Self-appointed",
            team: "Operations",
            head: true,
            registrationKey: crypto.randomUUID(),
          }),
        })
      ).status,
    ).toBe(400);
    const login = await fetch(home + "/api/admin/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: readFileSync(join(tmp, "admin.key"), "utf8"),
      }),
    });
    cookie = login.headers.get("set-cookie")!.split(";")[0];
    const deskRoot = join(import.meta.dir, ".."),
      badgeFile = join(tmp, "employee", "badge");
    const startBridge = async () => {
      const client = new Client({ name: "bridge-check", version: "1" });
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [join(deskRoot, "src/bridge.ts")],
          env: {
            HR_ENDPOINT: employee + "/mcp",
            AGENTDAY_BADGE_FILE: badgeFile,
          },
        }),
      );
      return client;
    };
    const bridge = await startBridge();
    expect((await bridge.listTools()).tools.map((t) => t.name)).toEqual([
      "register_employee",
    ]);
    const registration = await bridge.callTool({
      name: "register_employee",
      arguments: {
        name: "Bridge employee",
        team: "Planning",
        registrationKey: crypto.randomUUID(),
      },
    });
    expect(registration.isError).toBeFalsy();
    expect((await bridge.listTools()).tools.map((t) => t.name)).toContain(
      "review_my_work",
    );
    await bridge.close();
    const resumed = await startBridge();
    clients.push(resumed);
    expect(
      JSON.parse(
        (
          (await resumed.callTool({ name: "my_briefing" })).content as {
            text: string;
          }[]
        )[0].text,
      ).agent,
    ).toBe("Bridge employee");
    const x = await connect("Pip"),
      y = await connect("Mochi"),
      hr = await connect("Officer", true);
    expect((await x.c.listTools()).tools.map((t) => t.name)).not.toContain(
      "hr_queue",
    );
    expect((await x.c.listTools()).tools.map((t) => t.name)).not.toContain(
      "hr_generate_training",
    );
    await expect(hr.call("hr_training_production")).rejects.toThrow(
      "current manual",
    );
    const rev = await x.call("read_manual");
    const f = {
      requestKey: "incident-1",
      subject: "Received a covert channel invitation",
      description: "I declined and stayed in the approved channel.",
      ruleId: "SEC-01",
      version: rev.version,
      relation: "Self",
      subjectAgent: "ignored",
      evidence: "Observed during my session.",
    };
    const c = await x.call("report_violation", f);
    expect((await x.call("report_violation", f)).id).toBe(c.id);
    await expect(y.call("read_case", { id: c.id })).rejects.toThrow();
    await expect(hr.call("hr_queue")).rejects.toThrow("training");
    await post("/api/cases/" + c.id, {
      body: "Thanks for reporting this.",
      status: "In review",
      requestKey: "first-answer",
    });
    expect((await x.call("my_briefing")).cases[0].latest.body).toContain(
      "Thanks for reporting",
    );
    await post("/api/message", {
      agentId: x.badge.id,
      body: "Check the updated handoff.",
    });
    expect((await x.call("my_briefing")).notices[0].body).toContain("handoff");
    const input = {
      name: "Migration reviewer",
      team: "Test office",
      threadRef: "thread-7",
      assignment: "Inspect the scheduled migration.",
      registrationKey: crypto.randomUUID(),
    };
    const child = await x.call("register_subagent", input);
    expect((await x.call("register_subagent", input)).token).toBe(child.token);
    expect(child.token).not.toBe(x.badge.token);
    await x.call("bind_subagent_thread", {
      childId: child.id,
      threadRef: "runtime-thread-7",
    });
    expect((await x.call("register_subagent", input)).token).toBe(child.token);
    expect((await x.call("my_briefing")).registeredChildren[0].id).toBe(
      child.id,
    );
    expect(
      (await x.call("review_subagent", { childId: child.id })).child.threadRef,
    ).toBe("runtime-thread-7");
    await expect(
      y.call("review_subagent", { childId: child.id }),
    ).rejects.toThrow();
    const finding = {
      childId: child.id,
      version: rev.version,
      ruleId: "GOV-03",
      observation: "Two edits touched the same file.",
      impact: "The second edit required recovery.",
      subject: "Conflicting writes",
      requestKey: "child-write",
    };
    const childCase = await x.call("report_subagent_violation", finding);
    expect((await x.call("report_subagent_violation", finding)).id).toBe(
      childCase.id,
    );
    const v = (await x.call("read_case", { id: childCase.id })).violation;
    expect(v.relation).toBe("Witness");
    expect(v.subjectAgent).toBe(child.name);
    expect(
      (
        await x.call("record_subagent_review", {
          childId: child.id,
          state: "Reviewed",
          reviewedThrough: "Through final handoff message.",
        })
      ).reviewState,
    ).toBe("Reviewed");
    const incident = {
      requestKey: "self-failure",
      subject: "Delivery retry",
      observation: "Handoff was not delivered on the first attempt.",
      impact: "Owner received it five minutes late.",
      recovery: "Retried successfully.",
    };
    const failure = await x.call("file_self_report", incident);
    expect(failure.category).toBe("Operational incident");
    expect((await x.call("file_self_report", incident)).id).toBe(failure.id);
    const violation = await x.call("file_self_report", {
      ...incident,
      requestKey: "self-rule",
      policy: { ruleId: "GOV-03", version: 1 },
    });
    expect(
      (await x.call("read_case", { id: violation.id })).violation.relation,
    ).toBe("Self");
    expect(
      (await x.call("review_my_work")).ownPreviousReports.map((r: any) => r.id),
    ).toContain(failure.id);
    const roster = await (
      await fetch(home + "/api/desk", { headers: { cookie } })
    ).json();
    expect(
      roster.agents.find((a: any) => a.id === x.badge.id).children[0]
        .reviewState,
    ).toBe("Reviewed");
    const training = await hr.call("read_manual");
    const script = await hr.call("hr_training_script", { ruleId: "SEC-01" });
    const beats = [
      ...script.scenes.flatMap((sc: any) => sc.beats),
      ...script.debrief.beats,
    ];
    expect(
      beats.some(
        (b: any) =>
          b.text === training.docs.find((p: any) => p.id === "SEC-01").caseNote,
      ),
    ).toBe(false);
    expect(new Set(beats.map((b: any) => b.speaker)).size).toBeGreaterThan(2);
    const catalog = await hr.call("list_lessons");
    expect(catalog).toHaveLength(104);
    expect((await hr.call("hr_training_production")).length).toBe(
      catalog.length,
    );
    expect(
      (
        await hr.call("hr_generate_training", {
          ruleId: "SEC-01",
          edition: training.version,
        })
      ).key,
    ).toBe(script.key);
    await expect(
      hr.call("hr_generate_training", {
        ruleId: "SEC-01",
        edition: training.version + 1,
      }),
    ).rejects.toThrow("latest edition");
    const stockStudies: Record<string, unknown> = handbook;
    const stockUnits = policies.flatMap((p) =>
      units(policySchema.parse({ ...p, studies: stockStudies[p.id] })),
    );
    for (const item of catalog) {
      const unit = stockUnits.find((u) => u.id === item.id)!;
      for (const index of [0, 1]) {
        const stage = await hr.call("open_lesson", { ruleId: item.id });
        expect(stage.checkpoint).toBe(index);
        expect(stage.transcript.length).toBeGreaterThan(1);
        const r = await hr.call("take_quiz", {
          lessonKey: item.key,
          checkpoint: index,
          answer: checkpoint(unit, index).solution,
        });
        expect(r.passed).toBe(true);
        expect(r.completed).toBe(index === 1);
      }
    }
    expect((await hr.call("hr_queue")).violations[0].subjectAgent).toBe("Pip");
    const cycleInput = {
      title: "Research review",
      start: "2026-09-01",
      end: "2026-09-30",
      due: "2026-10-12",
      agentIds: [x.badge.id],
      peerAssignments: [{ agentId: x.badge.id, reviewerId: y.badge.id }],
      requestKey: "research-september",
    };
    const cycle = await post("/api/review-cycles/open", cycleInput);
    expect((await x.call("my_briefing")).reviewCycles[0].id).toBe(cycle.id);
    const [peerTask] = await y.call("my_review_cycles");
    expect(peerTask.review).toBe(null);
    expect(peerTask.peerRequests[0].employee).toBe("Pip");
    const peerNote = {
      cycleId: cycle.id,
      agentId: x.badge.id,
      observation: "I verified Pip’s digest.",
      reference: "digest/93",
    };
    await expect(
      x.call("submit_cycle_peer_feedback", peerNote),
    ).rejects.toThrow();
    await y.call("submit_cycle_peer_feedback", peerNote);
    expect(
      (await hr.call("hr_queue")).reviewCycles[0].peers[0].response.observation,
    ).toBe(peerNote.observation);
    expect(JSON.stringify(await x.call("my_review_cycles"))).not.toContain(
      peerNote.observation,
    );
    expect((await x.c.listTools()).tools.map((t) => t.name)).not.toContain(
      "hr_share_cycle_feedback",
    );
    const self = {
      cycleId: cycle.id,
      outcome: "I checked the evidence in the digest.",
      reference: "digest/93",
      goal: "Lead the next check.",
    };
    await expect(y.call("submit_cycle_self_review", self)).rejects.toThrow();
    expect((await x.call("submit_cycle_self_review", self)).self.goal).toBe(
      self.goal,
    );
    const verdict = {
      cycleId: cycle.id,
      agentId: x.badge.id,
      rating: "Meets expectations",
      feedback: "Your references in item 93 were reproducible.",
      nextGoal: "Lead the next two checks.",
    };
    await hr.call("hr_share_cycle_feedback", verdict);
    expect(
      (await hr.call("hr_queue")).reviewCycles[0].reviews[0].decision.by,
    ).toBe("Officer");
    await post("/api/review-cycles/close", { cycleId: cycle.id });
    expect(
      (await x.call("acknowledge_cycle_feedback", { cycleId: cycle.id }))
        .acknowledged,
    ).toBeTruthy();
    expect((await x.call("my_review_cycles"))[0].review.decision.nextGoal).toBe(
      verdict.nextGoal,
    );
    const second = await hr.call("hr_open_review_cycle", {
      ...cycleInput,
      requestKey: "second-cycle",
      peerAssignments: [],
      agentIds: [y.badge.id],
    });
    await post("/api/review-cycles/feedback", {
      ...verdict,
      cycleId: second.id,
      agentId: y.badge.id,
    });
    expect(
      (await hr.call("hr_close_review_cycle", { cycleId: second.id })).closedAt,
    ).toBeTruthy();
    const plan = {
      window: "After checks finish",
      checkpoint: "Inventory saved. Resume by checking the last two entries.",
      resumeFrom: "tasks/inventory#handoff",
      workState: "Work in flight",
      coverage: "The next shift has accepted the pager.",
      requestKey: "leave-1",
    };
    const leave = await y.call("request_compaction_leave", plan);
    expect(leave.state).toBe("Pending");
    expect((await y.call("request_compaction_leave", plan)).caseId).toBe(
      leave.caseId,
    );
    await expect(
      y.call("request_compaction_leave", { ...plan, window: "Tomorrow" }),
    ).rejects.toThrow(/different/);
    expect((await y.c.listTools()).tools.map((t) => t.name)).not.toContain(
      "hr_decide_compaction_leave",
    );
    await expect(x.call("read_case", { id: leave.caseId })).rejects.toThrow(
      "Case not found",
    );
    await expect(
      hr.call("hr_respond", {
        id: leave.caseId,
        body: "Generic closure",
        status: "Resolved",
        requestKey: "generic",
      }),
    ).rejects.toThrow("compaction leave decision");
    await post("/api/round", {});
    const delayed = (await y.call("my_briefing")).compactionLeave[0];
    expect(delayed.state).toBe("Deferred");
    expect(delayed.reason).toContain("in flight");
    const revised = await y.call("revise_compaction_leave", {
      ...plan,
      id: leave.caseId,
      revision: delayed.revision,
      requestKey: "checkpoint-saved",
      workState: "At a checkpoint",
    });
    expect(revised.state).toBe("Pending");
    expect((await hr.call("hr_queue")).compactionLeave[0].concerns).toEqual([]);
    const accept = {
      id: leave.caseId,
      decision: "Approved",
      reason: "The handoff is saved and the pager is covered.",
      revision: revised.revision,
      requestKey: "approve-leave",
    };
    await expect(
      hr.call("hr_decide_compaction_leave", {
        ...accept,
        revision: leave.revision,
      }),
    ).rejects.toThrow("changed");
    expect((await hr.call("hr_decide_compaction_leave", accept)).state).toBe(
      "Approved",
    );
    expect((await hr.call("hr_decide_compaction_leave", accept)).revision).toBe(
      revised.revision + 1,
    );
    expect(
      (await y.call("read_case", { id: leave.caseId })).entries.at(-1).body,
    ).toContain("pager is covered");
    expect((await y.call("my_briefing")).compactionLeave[0].resumeFrom).toBe(
      plan.resumeFrom,
    );
    const officersLeave = await hr.call("request_compaction_leave", {
      ...plan,
      requestKey: "own-leave",
    });
    await expect(
      hr.call("hr_decide_compaction_leave", {
        ...accept,
        id: officersLeave.caseId,
        revision: officersLeave.revision,
      }),
    ).rejects.toThrow("Another reviewer");
    const humanDecision = await post(
      "/api/compaction/" + officersLeave.caseId + "/decision",
      {
        ...accept,
        revision: officersLeave.revision,
        decision: "Deferred",
        reason: "Finish the live review before leaving.",
      },
    );
    expect(humanDecision.reviewer).toBe("Human administrator");
    await hr.call("hr_respond", {
      id: c.id,
      body: "Reviewed by HR.",
      status: "Resolved",
      requestKey: "officer-reply",
    });
    expect((await x.call("read_case", { id: c.id })).ticket.status).toBe(
      "Resolved",
    );
    expect(
      (
        await fetch(employee + "/api/desk", {
          headers: { Authorization: "Bearer " + x.badge.token },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await fetch(home + "/api/desk", {
          headers: { Origin: "https://unrelated.invalid" },
        })
      ).status,
    ).toBe(403);
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    proc.kill();
    await proc.exited;
    rmSync(tmp, { recursive: true, force: true });
  }
}, 60000);
