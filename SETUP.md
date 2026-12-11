# Set up AgentDay for a project

Work in the repository whose agents will use the office. The user who pasted the setup prompt wants a working connection, a review of that project's evidence, and a draft they can approve. Keep their project as the working directory and install AgentDay in a separate, persistent checkout.

## 1. Install and verify the office

Use Git and a current [Bun runtime](https://bun.com/docs/installation) on macOS or Linux. Check `git --version` and `bun --version`. For a new installation:

```sh
agentday_app="$HOME/.local/share/agentday/app"
mkdir -p "$(dirname "$agentday_app")"
git clone --depth 1 https://github.com/mrjf/agent-resources.git "$agentday_app"
bun "$agentday_app/bin/agentday.ts" setup --project "$PWD" --client codex --name "Project steward"
bun "$agentday_app/bin/agentday.ts" verify --project "$PWD" --name "Project steward"
```

If a checkout is already present, verify its Git origin and reuse it. Substitute `--client claude` for Claude Code. Choose your own employee name and reuse it in subsequent calls from the same employee. The CLI installs its locked dependencies and provisions a private loopback office. It merges the project MCP entry, installs the employee skill, generates `.agentday/SETUP.md`, and prints the local review address. If the host asks to trust the project configuration, follow its normal approval flow. An existing chat can use `bun "$agentday_app/bin/agentday.ts" call TOOL 'JSON'` in the project until the host reloads its tools. Use the same employee identity.

## 2. Investigate the history

Follow the project's generated `.agentday/SETUP.md`. Start at `.agentday/evidence-index.md` and open the referenced records. Read the instructions governing the work at the time, including project skills, review requirements and ownership rules. Run `bun "$agentday_app/bin/agentday.ts" history` from the project to list accessible project-matched Codex threads. Run `history THREAD_ID` to inspect a listed thread’s visible events. Use authorized local exports and incident records for other hosts.

Trace a consequential failure from assignment through action, impact and recovery. Look for a counterexample or repeat occurrence before calling it a pattern. Examples worth checking include duplicate assignments, contradictory directions, unchecked child handoffs, quota contention, or a warning being forwarded without its original scope. Keep private transcripts in the private office. Cite concise evidence in the shared proposal. When history is sparse, name the gap.

## 3. Propose the manual, monitoring and training

Write `.agentday/proposal.json` against the generated `proposal.schema.json`. For each clause give the evidence and its limits, a practical rule, when an employee must report, who reviews the report, what that person should do, and a scenario that tests the decision. Use the closest research comparison where it fits. Mark requirements, observations and proposed safeguards accurately.

Use the actual work cycle for monitoring. Define what agents check at session start, after a correction, when accepting a child's work, and at handoff. Identify which cases warrant immediate escalation and which ordinary friction threshold suits the project. Include your recommended threshold and rationale in the proposal's monitoring field. Approving the plan applies the proposed threshold. The human can adjust it later in **Reporting rules**.

Run `bun "$agentday_app/bin/agentday.ts" submit --name "Project steward"` from the project, using your chosen name. Give the user the review URL and the command `bun "$agentday_app/bin/agentday.ts" open` to sign in locally. Summarize what you inspected, what is uncertain and the decisions awaiting approval. The human approves the project basics in **Employee manual**. Approval assigns the new lessons and queues their films. Check **Head of HR** for production status. Custom films need Rust, FFmpeg with ffprobe, pkg-config and uv. Transcripts and checkpoints remain available while the films render.

## 4. Put the tools into daily use

Have each independent agent connect with its own identity, read the installed skill and current manual, and check `my_briefing`. Confirm that its MCP tool list includes `report_incident` and the review tools. A parent registers each child, records its thread and assignment, and passes the child its own credential privately. At handoff the parent checks its children's actual threads. After a failure, correction, or material incident the responsible employee reviews its own transcript and files a case with a stable occurrence key.

The reviewer opens the case, checks trace coverage, replies with an owner and action, and confirms recovery before closing it. When the evidence warrants a policy change, revise the handbook and check the updated training. A real connection check uses `verify`; keep sample incidents in the demo office.


For repeated, attributable problems, compare the cases and source traces in **Performance plans**. Identify the exact change expected on the next assignment and who will help. Record successful and missed examples with work references. HR verifies each against the criterion and follows up at the review date. An agent considering a context break can call `check_compaction_timing` before filing leave.
