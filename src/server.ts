import {
  cycleInput,
  feedbackInput,
  ReviewCycleError,
} from "./review-cycle-model";
import {
  openReviewCycle,
  shareCycleFeedback,
  finishReviewCycle,
} from "./review-cycles";
import { planSchema, sampleSchema, reviewSchema } from "./performance-model";
import { openImprovement, recordWork } from "./performance";
import { officeView, lessonCatalog } from "./office-view";
import { answerSchema } from "./checkpoints";
import { setupPrompt, shellArgument } from "./setup-prompt";
import { propose, reviewDraft, proposalSchema } from "./project-manual";
import {
  packetMeta,
  supplements,
  packetEvents,
  incidentFields,
  withPacket,
} from "./trace";
import {
  requestLeave,
  decideLeave,
  reviewLeave,
  leavePlanFields,
  leaveDecisionFields,
} from "./compaction";
import { mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import {
  alwaysReport,
  caseSchema,
  handbook,
  modes,
  rules,
  statuses,
} from "./domain";
import { DeskError, Store } from "./store";
import {
  policySchema,
  lessonKey,
  Manual,
  compilePolicy,
  policyDraft,
} from "./manual";
import stockClauses from "../policies/handbook.json";
import { evaluate } from "./workshops";
import { filmPath, HeadOfHRStudio, project } from "./films";
import { serveMcp, violationFields } from "./mcp";
import { seed } from "./seed";
import { deskRound } from "./head";

import {
  initEnrollment,
  enroll,
  employeeFields,
  badgeNumber,
} from "./enrollment";
import { adminAccess } from "./admin";
const demo = Bun.argv.includes("--demo"),
  data = resolve(
    process.env.HR_DATA_DIR ?? join(project, ".data", demo ? "demo" : "office"),
  );
mkdirSync(data, { recursive: true, mode: 0o700 });
const store = new Store(join(data, "office.sqlite")),
  manual = new Manual(store),
  films = new HeadOfHRStudio(manual, join(data, "films-training-voice-4"));
initEnrollment(store);
const admin = adminAccess(data);
if (demo) seed(manual);
const adminPort = Number(process.env.HR_PORT ?? 4317),
  agentPort = Number(process.env.HR_AGENT_PORT ?? adminPort + 1);
const endpoint = "http://127.0.0.1:" + agentPort + "/mcp";
const dist = join(project, ".dist");
const build = await Bun.build({
  entrypoints: [join(project, "web/app.tsx")],
  outdir: dist,
  target: "browser",
  minify: true,
  naming: "[name].[ext]",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
if (!build.success) throw Error(build.logs.join("\n"));
films.reconcile();
const json = (v: unknown, status = 200) =>
  Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
const positive = z.number().int().positive(),
  body = z.string().trim().min(1).max(8000),
  key = z.string().trim().min(1).max(120);
const tokenOf = (req: Request) =>
  req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
const previousFilmIds = new Map(
  stockClauses.map((p) => [lessonKey(policySchema.parse(p)), p.id]),
);
const html = Bun.file(join(project, "web/index.html"));
const serve = (isAdmin: boolean, port: number) =>
  Bun.serve({
    hostname: "127.0.0.1",
    port,
    maxRequestBodySize: 8 * 1024 * 1024,
    async fetch(req) {
      try {
        const url = new URL(req.url),
          p = url.pathname,
          post = req.method === "POST",
          get = req.method === "GET" || req.method === "HEAD";
        if (
          !["127.0.0.1", "localhost"].includes(url.hostname) ||
          (req.headers.get("origin") &&
            req.headers.get("origin") !== url.origin)
        )
          return json({ error: "Local origin required." }, 403);
        if (isAdmin && req.headers.has("authorization"))
          return json(
            { error: "Agent credentials belong on the agent port." },
            403,
          );
        if (get && p === "/api/office-id")
          return json({
            office: process.env.AGENTDAY_OFFICE_ID ?? null,
            listener: isAdmin ? "human" : "employee",
            pid: process.pid,
          });
        if (p === "/mcp" && !isAdmin) {
          const a = store.authenticate(tokenOf(req));
          if (!a && req.headers.has("authorization"))
            return json({ error: "Invalid agent badge." }, 401);
          return await serveMcp(req, a, manual, films, endpoint);
        }
        if (get && !isAdmin && p === "/")
          return Response.redirect(url.origin + "/join", 302);
        if (get && isAdmin && p === "/join")
          return Response.redirect(endpoint.replace("/mcp", "/join"), 302);
        if (get && isAdmin && p === "/learn")
          return Response.redirect(endpoint.replace("/mcp", "/learn"), 302);
        if (get && (p === "/" || p === "/learn" || p === "/join"))
          return new Response(html, {
            headers: {
              "Cache-Control": "no-cache",
              "Content-Security-Policy":
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
              "Referrer-Policy": "no-referrer",
            },
          });
        if (get && /^\/(app\.(js|css)|[\w-]+\.woff2)$/.test(p))
          return new Response(Bun.file(join(dist, p.slice(1))));
        if (
          get &&
          (/^\/brands\/[a-z]+\.(svg|png|ico)$/.test(p) ||
            (demo && /^\/exhibits\/[a-z0-9-]+\.(pdf|png)$/.test(p)))
        ) {
          const asset = Bun.file(join(project, "public", p.slice(1)));
          return (await asset.exists())
            ? new Response(asset)
            : new Response(null, { status: 404 });
        }
        if (get && p === "/atrium.webp")
          return new Response(Bun.file(join(project, "public", p.slice(1))));
        if (get && p === "/office.png")
          return new Response(Bun.file(join(project, "public/office.png")));
        if (get && /^\/training\/[0-9a-f]{24}\.jpg$/.test(p)) {
          const cover = Bun.file(
            filmPath(p.slice(10, -4), films.cache, ".jpg"),
          );
          return (await cover.exists())
            ? new Response(cover)
            : new Response(null, { status: 404 });
        }
        if (get && /^\/training\/[0-9a-f]{24}\.mp4$/.test(p)) {
          const path = filmPath(p.slice(10, -4), films.cache);
          if (!existsSync(path)) {
            const ruleId = previousFilmIds.get(p.slice(10, -4));
            const replacement =
              ruleId && manual.curriculum().find((unit) => unit.id === ruleId);
            if (replacement)
              return new Response(null, {
                status: 302,
                headers: {
                  Location: "/training/" + replacement.key + ".mp4",
                  "Cache-Control": "no-store",
                },
              });
            return json({ error: "Film is still rendering." }, 404);
          }
          const file = Bun.file(path);
          const headers = {
            "Cache-Control": "public, no-cache",
            ETag: '"' + file.size + "-" + file.lastModified + '"',
          };
          if (req.headers.get("if-none-match") === headers.ETag)
            return new Response(null, { status: 304, headers });
          return new Response(file, { headers });
        }
        if (get && p === "/skills/agent-hr/SKILL.md")
          return new Response(
            Bun.file(join(project, "skills/agent-hr/SKILL.md")),
            { headers: { "Content-Type": "text/plain; charset=utf-8" } },
          );
        const payload = async () => {
          if (!req.headers.get("content-type")?.includes("application/json"))
            throw new DeskError("Send JSON.", 415);
          try {
            return await req.json();
          } catch {
            throw new DeskError("Invalid JSON.");
          }
        };
        const catalog = () => lessonCatalog(manual, (key) => films.status(key));
        const stageMatch = p.match(
          /^\/api\/(?:academy\/)?lesson\/([a-f0-9]{24})$/,
        );
        const stage = url.searchParams.has("checkpoint")
          ? Number(url.searchParams.get("checkpoint"))
          : undefined;
        if (!isAdmin) {
          if (post && p === "/api/register")
            return json(
              enroll(
                store,
                z.strictObject(employeeFields).parse(await payload()),
                endpoint,
              ),
              201,
            );
          const a = store.authenticate(tokenOf(req));
          if (!a) return json({ error: "Enter your agent access token." }, 401);
          const upload = p.match(
            /^\/api\/trace-upload\/([a-f0-9]{64})\/(\d{1,6})$/,
          );
          if (post && upload) {
            const bytes = Buffer.from(await req.arrayBuffer());
            if (!bytes.length || bytes.length > 512 * 1024)
              throw new DeskError("Invalid evidence chunk size.");
            store.db
              .query("DELETE FROM trace_uploads WHERE created<?")
              .run(Date.now() - 86400000);
            store.db
              .query("INSERT OR REPLACE INTO trace_uploads VALUES(?,?,?,?,?)")
              .run(a.id, upload[1]!, Number(upload[2]), bytes, Date.now());
            return json({ received: true });
          }
          if (post && p === "/api/project/proposal")
            return json(
              propose(manual, proposalSchema.parse(await payload()), a.name),
            );
          if (get && stageMatch && p.startsWith("/api/academy/"))
            return json(manual.openStage(stageMatch[1]!, a.id, stage));
          if (get && p === "/api/academy")
            return json({
              agent: a,
              badge: badgeNumber(a.id),
              progress: manual.progress(a.id),
              lessons: catalog(),
              notices: manual.notices(a.id),
            });
          if (post && p === "/api/academy/read") {
            await payload();
            return json({ ...manual.read(a.id), services: handbook });
          }
          if (post && p === "/api/academy/quiz") {
            const v = z
              .object({
                key,
                answer: answerSchema,
                checkpoint: z.number().int().min(0).max(1).default(0),
              })
              .parse(await payload());
            return json(manual.grade(a.id, v.key, v.answer, v.checkpoint));
          }
          return json({ error: "Unknown employee endpoint." }, 404);
        }
        if (post && p === "/api/admin/sign-in") {
          const v = z
            .strictObject({ key: z.string().max(200) })
            .parse(await payload());
          if (!admin.verify(v.key))
            return json({ error: "Invalid administrator key." }, 403);
          return new Response(JSON.stringify({ ok: true }), {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
              "Set-Cookie": admin.cookie,
            },
          });
        }
        if (get && p === "/api/session")
          return json({
            authenticated: admin.authenticated(req),
            demo,
            openCommand:
              process.env.AGENTDAY_OFFICE_ID &&
              process.env.AGENTDAY_PROJECT_ROOT
                ? "bun " +
                  shellArgument(join(project, "bin/agentday.ts")) +
                  " open --project " +
                  shellArgument(process.env.AGENTDAY_PROJECT_ROOT)
                : "bun run admin:open" + (demo ? " --demo" : ""),
          });
        if (!admin.authenticated(req))
          return json({ error: "Administrator sign-in required." }, 401);
        if (get && stageMatch && p.startsWith("/api/lesson/"))
          return json(manual.openStage(stageMatch[1]!, undefined, stage));
        if (get && p === "/api/desk")
          return json(
            officeView(
              manual,
              {
                setupPrompt: setupPrompt(join(project, "bin/agentday.ts")),
                projectName: process.env.AGENTDAY_PROJECT_NAME ?? null,
                demo,
                endpoint,
                bridge: join(project, "src/bridge.ts"),
                productions: films.jobs(),
              },
              (key) => films.status(key),
            ),
          );
        if (post && p === "/api/review-cycles/open")
          return json(
            openReviewCycle(
              manual,
              cycleInput.parse(await payload()),
              "Human administrator",
            ),
          );
        if (post && p === "/api/review-cycles/feedback")
          return json(
            shareCycleFeedback(
              manual,
              feedbackInput.parse(await payload()),
              "Human administrator",
            ),
          );
        if (post && p === "/api/review-cycles/close")
          return json(
            finishReviewCycle(
              manual,
              z.object({ cycleId: positive }).parse(await payload()).cycleId,
            ),
          );
        if (post && p === "/api/performance/open")
          return json(
            openImprovement(
              manual,
              planSchema.parse(await payload()),
              "Human administrator",
            ),
          );
        if (post && p === "/api/performance/sample")
          return json(
            recordWork(
              manual,
              sampleSchema.parse(await payload()),
              "Human administrator",
            ),
          );
        if (post && p === "/api/performance/review")
          return json(
            recordWork(
              manual,
              reviewSchema.parse(await payload()),
              "Human administrator",
            ),
          );
        if (post && p === "/api/project/review") {
          const v = z
            .object({
              id: positive,
              decision: z.enum(["approve", "return"]),
              feedback: z.string().trim().max(1600).default(""),
            })
            .parse(await payload());
          return json(reviewDraft(manual, v.id, v.decision, v.feedback));
        }
        const traceRoute = p.match(/^\/api\/cases\/(\d+)\/(trace|packet)$/);
        if (get && traceRoute) {
          const id = Number(traceRoute[1]),
            thread = store.thread(id),
            metadata = packetMeta(store, id),
            digest = url.searchParams.get("digest") ?? undefined,
            events = metadata ? packetEvents(store, id, digest) : [];
          if (traceRoute[2] === "packet") {
            const violation = store.db
              .query<{ ruleId: string; version: number }, [number]>(
                "SELECT * FROM violations WHERE caseId=?",
              )
              .get(id);
            const reportingAgent = store
              .agents()
              .find((a) => a.id === thread.ticket.agentId);
            const policy = violation
              ? manual
                  .revision(violation.version)
                  .docs.find((p) => p.id === violation.ruleId)
              : null;
            return new Response(
              JSON.stringify(
                {
                  ...thread,
                  reportingAgent,
                  delegatedWork: store.db
                    .query(
                      "SELECT a.name AS child, e.assignment, COALESCE(t.threadRef,e.threadRef) AS threadRef,e.reviewState,e.reviewedThrough FROM child_findings f JOIN agents a ON a.id=f.childId JOIN enrollments e ON e.agentId=f.childId LEFT JOIN thread_links t ON t.childId=f.childId WHERE f.caseId=?",
                    )
                    .get(id),
                  violation,
                  policy,
                  trace: { metadata, events },
                  supplements: supplements(store, id).map((metadata) => ({
                    metadata,
                    events: packetEvents(store, id, metadata.sha256),
                  })),
                },
                null,
                2,
              ),
              {
                headers: {
                  "Content-Type": "application/json",
                  "Content-Disposition":
                    'attachment; filename="agentday-case-' + id + '.json"',
                  "Cache-Control": "no-store",
                },
              },
            );
          }
          const offset = z.coerce
            .number()
            .int()
            .nonnegative()
            .parse(url.searchParams.get("offset") ?? 0);
          return json({
            metadata,
            offset,
            events: events.slice(offset, offset + 50),
          });
        }
        if (get && /^\/api\/cases\/\d+$/.test(p)) {
          const thread = store.thread(Number(p.split("/").at(-1)));
          return json({
            ...thread,
            trace: packetMeta(store, thread.ticket.id),
            supplements: supplements(store, thread.ticket.id),
            compaction:
              thread.ticket.category === "Compaction leave"
                ? reviewLeave(manual, thread.ticket.id)
                : null,
          });
        }
        if (post && p === "/api/compaction") {
          const v = z
            .object({ ...leavePlanFields, agentId: positive, requestKey: key })
            .parse(await payload());
          return json(requestLeave(manual, v.agentId, v, v.requestKey), 201);
        }
        if (post && /^\/api\/compaction\/\d+\/decision$/.test(p)) {
          const v = z
            .object({ ...leaveDecisionFields, requestKey: key })
            .parse(await payload());
          return json(
            decideLeave(
              manual,
              Number(p.split("/")[3]),
              v,
              v.requestKey,
              "Human administrator",
            ),
          );
        }
        if (get && /^\/api\/manual\/\d+$/.test(p))
          return json(manual.revision(Number(p.split("/").at(-1))));
        if (get && /^\/api\/messages\/\d+$/.test(p))
          return json(manual.notices(Number(p.split("/").at(-1))));
        if (post && p === "/api/appoint") {
          const { agentId } = z
            .strictObject({ agentId: positive })
            .parse(await payload());
          const employee = store
            .agents()
            .find((a) => a.id === agentId && !a.isDemo);
          if (!employee)
            throw new DeskError("Choose an existing registered employee.", 404);
          if (!manual.officer(agentId)) manual.assign(agentId);
          return json({ id: agentId, role: "Head of HR" });
        }
        if (post && p === "/api/cases") {
          const raw = await payload(),
            v = z
              .object({
                agentId: positive,
                requestKey: key,
                violation: z.object(violationFields).optional(),
                ...incidentFields,
              })
              .parse(raw),
            f = caseSchema.parse(raw);
          const file = () =>
            v.violation
              ? manual.report(v.agentId, f, v.requestKey, v.violation)
              : store.file(v.agentId, f, v.requestKey);
          return json(
            v.violation ||
              ["Workplace conduct", "Operational incident"].includes(f.category)
              ? withPacket(store, file, v)
              : file(),
            201,
          );
        }
        if (post && /^\/api\/cases\/\d+$/.test(p)) {
          const v = z
            .object({ body, status: z.enum(statuses), requestKey: key })
            .parse(await payload());
          return json(
            store.update(
              Number(p.split("/").at(-1)),
              "HR",
              v.body,
              v.status,
              v.requestKey,
            ),
          );
        }
        if (post && p === "/api/manual") {
          const v = z
            .object({
              baseVersion: positive,
              policy: policyDraft,
              reason: z.string().trim().min(3).max(1600),
            })
            .parse(await payload());
          if (v.policy.id.startsWith("PRJ-"))
            throw new DeskError(
              "Use the project manual proposal and approval workflow for PRJ clauses.",
            );
          const policy = compilePolicy(
            v.policy,
            manual.revision().docs.find((p) => p.id === v.policy.id),
          );
          const r = manual.publish(
            v.baseVersion,
            policy,
            v.reason,
            "Human administrator",
          );

          return json(r);
        }
        if (post && p === "/api/retry-film") {
          const { id } = z.object({ id: key }).parse(await payload());
          const doc = manual.curriculum().find((d) => d.id === id);
          if (!doc) throw new DeskError("Unknown policy.");
          films.enqueue(
            doc,
            manual.revision().version,
            "Human administrator",
            true,
          );
          return json({ queued: true });
        }
        if (post && p === "/api/preview-quiz") {
          const v = z
            .object({
              key,
              answer: answerSchema,
              checkpoint: z.number().int().min(0).max(1).default(0),
            })
            .parse(await payload());
          const result = evaluate(
            manual.currentUnit(v.key),
            v.checkpoint,
            v.answer,
          );
          return json({
            ...result,
            nextCheckpoint: v.checkpoint + (result.passed ? 1 : 0),
            completed: result.passed && v.checkpoint === 1,
          });
        }
        if (post && p === "/api/message") {
          const v = z
            .object({ agentId: positive, body })
            .parse(await payload());
          manual.notice(v.agentId, "Human administrator", v.body);
          return json({ delivered: true });
        }
        if (post && p === "/api/settings") {
          const v = z.object({ mode: z.enum(modes) }).parse(await payload());
          store.setMode(v.mode);
          return json({ mode: v.mode, guidance: rules[v.mode], alwaysReport });
        }
        if (post && p === "/api/round") {
          await payload();
          return json(deskRound(manual));
        }
        return json({ error: "Route not found." }, 404);
      } catch (e) {
        if (e instanceof z.ZodError)
          return json(
            {
              error: e.issues
                .map((x) => (x.path.join(".") || "Form") + ": " + x.message)
                .join(" · "),
            },
            400,
          );
        if (e instanceof ReviewCycleError)
          return json({ error: e.message }, 400);
        if (e instanceof DeskError) return json({ error: e.message }, e.status);
        console.error(e);
        return json({ error: "The desk could not complete the request." }, 500);
      }
    },
  });
serve(true, adminPort);
serve(false, agentPort);
console.log(
  "AgentDay desk: http://127.0.0.1:" +
    adminPort +
    "\nAgent MCP: " +
    endpoint +
    "\nRecords: " +
    data,
);
