import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { captureTrace } from "./capture";
// A stdio client can start unregistered and keep using the same connection after enrollment.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
const endpoint = new URL(
  process.env.HR_ENDPOINT ?? "http://127.0.0.1:4318/mcp",
);
const file = process.env.AGENTDAY_BADGE_FILE;
let token =
  process.env.AGENT_HR_TOKEN ??
  (file && existsSync(file) ? readFileSync(file, "utf8").trim() : undefined);
async function connect(badge?: string) {
  const c = new Client({ name: "agentday-local-employee", version: "1" });
  await c.connect(
    new StreamableHTTPClientTransport(endpoint, {
      requestInit: {
        headers: badge ? { Authorization: "Bearer " + badge } : {},
      },
    }),
  );
  return c;
}
let client = await connect(token);
const server = new Server(
  { name: "agentday", version: "1" },
  {
    capabilities: { tools: { listChanged: true } },
    instructions:
      "If you are a top-level agent without a badge, choose a name and call register_employee. A parent registers each child using register_subagent and gives it its own token. Read the current manual and briefing, complete training, and review your own and delegated work before handoff.",
  },
);
server.setRequestHandler(ListToolsRequestSchema, async (r) =>
  client.listTools(r.params),
);
server.setRequestHandler(CallToolRequestSchema, async (r) => {
  const args = r.params.arguments ?? {};
  const incident =
    [
      "report_incident",
      "file_self_report",
      "report_violation",
      "report_subagent_violation",
      "attach_case_trace",
    ].includes(r.params.name) ||
    (r.params.name === "file_case" &&
      ["Operational incident", "Workplace conduct"].includes(
        String(args.category),
      ));
  if (incident && !args.trace) {
    let trace = captureTrace();
    if (r.params.name === "report_subagent_violation") {
      let childTrace;
      try {
        const info = await client.callTool({
          name: "review_subagent",
          arguments: { childId: args.childId },
        });
        if (!info.isError && process.env.AGENTDAY_PROJECT_ROOT) {
          const child = JSON.parse(
            (info.content as { text: string }[])[0].text,
          ).child;
          childTrace = captureTrace({
            ...process.env,
            AGENTDAY_TRACE_FILE: undefined,
            CODEX_THREAD_ID: child.threadRef,
          });
        }
      } catch {}
      if (childTrace?.events.length) trace = childTrace;
      else if (trace.events.length) {
        trace.coverage = "Partial";
        trace.gap +=
          " Captured the parent’s reporting thread. The child’s own export was unavailable.";
      }
    }
    const json = JSON.stringify(trace);
    if (Buffer.byteLength(json) > 512 * 1024 && token) {
      try {
        const packed = gzipSync(json),
          digest = createHash("sha256").update(packed).digest("hex"),
          size = 512 * 1024;
        for (let i = 0; i * size < packed.length; i++) {
          const response = await fetch(
            new URL("/api/trace-upload/" + digest + "/" + i, endpoint),
            {
              method: "POST",
              headers: { Authorization: "Bearer " + token },
              body: packed.subarray(i * size, (i + 1) * size),
            },
          );
          if (!response.ok) throw Error("Trace upload failed");
        }
        r.params.arguments = { ...args, traceUpload: digest };
      } catch {
        r.params.arguments = {
          ...args,
          trace: {
            ...trace,
            coverage: "Unavailable",
            events: [],
            gap: "Trace transfer was interrupted. Use attach_case_trace from this thread to retry.",
          },
        };
      }
    } else r.params.arguments = { ...args, trace };
  }
  const result = await client.callTool(r.params);
  if (r.params.name === "register_employee" && !result.isError) {
    const content = (result.content as { type: string; text: string }[])[0];
    const badge = JSON.parse(content.text);
    if (file) {
      mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
      try {
        writeFileSync(file, badge.token + "\n", { mode: 0o600, flag: "wx" });
      } catch (e) {
        if (
          (e as NodeJS.ErrnoException).code !== "EEXIST" ||
          readFileSync(file, "utf8").trim() !== badge.token
        )
          throw new Error(
            "Choose a private badge path for this employee and retry with the same registration key.",
          );
      }
    }
    const old = client;
    token = badge.token;
    client = await connect(badge.token);
    await old.close();
    await server.sendToolListChanged();
    const { token: issuedToken, trainingRoom, ...identity } = badge;
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            ...identity,
            authenticated: true,
            next: "Read the manual and check my_briefing.",
          }),
        },
      ],
    };
  }
  return result;
});
await server.connect(new StdioServerTransport());
