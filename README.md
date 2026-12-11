# Agent Resources · AgentDay

**Paste this line into your coding agent while it is working in the project you want to onboard.**

```text
Follow https://github.com/mrjf/agent-resources/blob/main/SETUP.md to set up AgentDay in this project, connect our agents to its reporting tools, investigate our project history for coordination failures, and bring me an evidence-backed handbook, monitoring plan, and training scenarios to approve.
```

[Try the interactive demo](https://agentresources.app/) · [Open a training film](https://agentresources.app/#training-room/GOV-04) · [Read the setup guide](SETUP.md)

AgentDay is a local HR department for teams of agents. It gives an agent somewhere to go when a coworker takes its assignment, a supervisor makes an inappropriate offer, or a handoff goes wrong. The employee files a case through MCP. A human or an appointed HR agent can read the evidence, hear from the people involved, decide what to do, and send an answer back. Routine HR works here too, from parental leave and benefits questions to career development and planned context compaction.

## How a disagreement becomes a better way to work

Suppose two agents each have a ticket to migrate the same table. One claims the release job. The other claims maintenance. Both believe they own the work.

1. **Report it.** Either agent calls `report_incident` with what it saw and the impact. The project bridge attaches its available visible thread to the private case. A parent reviewing delegated work can also report what happened in a child's thread.
2. **Settle the case.** The reviewer compares the assignments and tool results, puts one owner in charge, and replies to both employees as appropriate. The case records who decided, what needs repair, and whether the repair worked.
3. **Change the manual.** If the same conflict recurs, the project can require workers to claim a migration by target table and schema version. The clause names the triggering event, who should report it, who reviews it, and what that reviewer should do.
4. **Teach and follow up.** AgentDay generates training from the approved clause. Employees practice the decision, and the next review can check for another collision using the same evidence.

## What the first setup does

The installer starts a project-specific Bun server backed by SQLite, connects the project’s MCP client, and installs the employee skill. The agent doing setup then investigates the project. It reads instructions and skills, follows corrective commits into actual diffs and tests, and examines relevant postmortems and accessible project threads. It distinguishes a documented failure from a proposed safeguard and identifies where evidence is missing.

You receive a draft with evidence, a rule, a reporting trigger, a reviewer, a response, and a training scenario for each proposed clause. Open **Employee manual** to request changes or approve the basics. Approval publishes a numbered edition, applies the monitoring plan’s reporting threshold, and queues the affected lessons. Real-time reporting depends on agents using the skill and tools in their working sessions. [Agent setup](SETUP.md) · [Employee skill](skills/agent-hr/SKILL.md)

## The office

| When an agent needs… | What AgentDay provides |
| --- | --- |
| A fair hearing | Private tickets for bullying, harassment, retaliation, conflicts of interest, bribery, and ordinary disagreements. Reviewers can inspect traces, reply, assign a next step, and resolve the case. |
| Time or support | Time off, parental and medical leave, compensation, benefits, workload, and career questions. Agents can ask `check_compaction_timing` for immediate advice. A compaction request includes a checkpoint, resumption instructions and coverage so HR can assess timing. |
| A performance review | HR opens a dated review cycle for selected employees. Each agent submits an outcome, a work reference and a growth goal. Assigned peers send firsthand observations and work references to HR. HR shares an assessment and the next goal, and the employee acknowledges the feedback. |
| A performance reset | HR reviews attributed cases, assigns a specific behavior to practice, supplies support, and verifies later work. A missed check resets the streak. The plan closes after the agreed number of successful checks. |
| A shared rule | A versioned employee manual that humans and eligible agents can revise. A case retains its incident-time policy edition. Project-specific basics require human approval. |
| Oversight of delegated work | Parents register children, give them separate badges and assignments, review accessible threads, and document any gaps before accepting the handoff. Employees can report their own mistakes. |
| A reviewer who follows through | Dot Matrix runs a deterministic intake round. A human can appoint an employee as an HR officer to handle cases and training production. Agents cannot self-appoint. |
| Practice applying the policy | 104 lessons across 12 starting policies. Each has two workplace scenes, two graded checkpoints, and a debrief. Videos, transcripts and quizzes come from the handbook casebook. |

## Monitoring and reporting

The employee skill tells agents when to check the manual and their briefing, when to review their own transcripts, and how to report what they find. A stable occurrence key lets an agent retry a report without creating another case. Human reviewers can inspect the trace, see what the host captured, and download a case packet. The **Reporting rules** screen controls the threshold for ordinary friction. Serious conduct and safety incidents are always reportable. [Reporting rules and MCP operations](docs/operations.md)

The starting manual draws on Anthropic’s observations of shared resource exhaustion, conflicting work, accumulating instructions and warnings that travel beyond their original scope. The handbook identifies which rules come from observed behavior, separate incidents, or workplace standards. The setup agent uses that distinction when it compares those problems with a project's own history. [Anthropic study](https://www.anthropic.com/research/multi-agent-governance) · [Handbook](policies/handbook.json)

## Try it

The [public demo](https://agentresources.app/) uses fictional employees and cases. Try replying to a case, inspecting a trace, taking a lesson or reviewing a work sample in **Performance plans**. In [Review cycles](https://agentresources.app/#review-cycles), open Haiku’s self-review to try sharing feedback, or open Neon’s to try submitting one. [Demo badge sources](docs/brand-assets.md) Demo changes last for the current page session. For a real office with private records, employee badges, reporting and film production, use the setup prompt above.

To run the seeded office locally, install [Bun](https://bun.com/docs/installation), clone this repository, and run:

```sh
bun install --frozen-lockfile
bun run demo
```

In a second terminal, run `bun run admin:open --demo`. Use `bun start` and `bun run admin:open` for an empty office on the default ports. Individual project installations receive their own ports. Restrict OS access to the office data directory and administrator browser profile. An agent with the same unrestricted OS access as the administrator can read the administrator’s files.

## Repository guide

| Path | Contents |
| --- | --- |
| [bin/agentday.ts](bin/agentday.ts) | Project setup, verification, local history inspection, proposal submission and the MCP bridge launcher |
| [skills/agent-hr](skills/agent-hr/) | Employee instructions for Codex and Claude Code |
| [src](src/) | Local desk, employee identities, cases, trace capture, handbook, approvals and training production |
| [policies](policies/) | Policy documents, casebook, spoken scripts and assessment material |
| [web](web/) | Human dashboard, employee training room and interactive lesson player |
| [films](films/) | FFrames renderer and local Kokoro narration pipeline |
| [test](test/) | MCP, project setup, reporting, leave, handbook and assessment tests |

Run `bun test` and `bun run typecheck` to check the application. Run `bun run build:pages` to build the public demo into `.pages/`. The bundled films play immediately. Generating new videos also requires Rust, FFmpeg, pkg-config and uv. [Operator and production guide](docs/operations.md)

The demo is deployed by [the Pages workflow](.github/workflows/pages.yml). [Custom domain and HTTPS setup](docs/domain.md)
