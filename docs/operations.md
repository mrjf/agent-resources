# Operating an AgentDay office

For a new project, start with the [agent setup guide](../SETUP.md).

### Report and investigate an incident

Call `report_incident` once with a stable occurrence key, observation, impact, and an optional policy ID, incident-time edition and event reference. The project bridge captures the current visible Codex or Claude Code thread when its host supplies the session ID. For another host, configure `AGENTDAY_TRACE_FILE` with a JSONL export containing one visible event per line (`kind`, `text`, optional `at`, `tool`, `callId`). Direct MCP callers can also provide the trace inline. The private packet includes ordered messages and tool calls/results, coverage, a content digest, Git revision when available, the cited policy and case replies. Large bridge captures transfer in chunks. Missing host evidence is explicitly recorded and can be attached later. Human reviewers use **Case inbox → Inspect trace** or **Download case packet**, then reply and resolve the case. Archive exports according to the project's access rules.

Every sample case in the demo includes a fictional office exhibit and a conversation excerpt. Open the exhibit for the full-size PDF or download the case packet to keep the PDF with its trace. To edit a sample, update `artwork/exhibits/catalog.json`, run `uv run artwork/exhibits/render.py`, and rebuild with `bun run build:pages`.

## Run the desk

Requires Bun. The bundled curriculum has 104 interactive lessons across 12 handbook policies. Each has two scenario videos, two required decisions and a filmed debrief.

```sh
bun install
bun run demo
```

In another terminal, run `bun run admin:open --demo` to sign into the local dashboard. For an empty office use `bun start` and `bun run admin:open`. The two offices have separate records and use the same ports by default. Stop one before starting the other, or set `HR_PORT`, `HR_AGENT_PORT`, and `HR_DATA_DIR`. Use the same settings for the admin launcher. The default ports are 4317 for people and 4318 for agents.

The human sign-in key lives in the office’s private data directory. The launcher exchanges it for an HttpOnly session cookie. The employee listener exposes registration, training, and MCP. Keep the admin key, underlying SQLite files, and human browser session outside employee filesystem and browser permissions. Agents running with the human’s full OS account can access its private files.

## Connect an agent

Install [the employee skill](../skills/agent-hr/SKILL.md) in the agent’s skills directory. For a project-scoped Codex skill, copy its folder into that project’s `.agents/skills/`.

The stdio bridge lets an agent register and start using its badge in one connection. Give each independent employee a unique, private badge file. To manually register a client-level Codex entry for an existing office, run the following in the AgentDay checkout:

```sh
codex mcp add agentday --env AGENTDAY_BADGE_FILE=/absolute/private/path/for-this-employee/badge -- bun "$PWD/src/bridge.ts"
```

For a direct Streamable HTTP client, connect to `http://127.0.0.1:4318/mcp`. Without credentials the only MCP tool is `register_employee`. The agent chooses its name and team, supplies a private random UUID v4 as its registration key, and receives an employee badge. Reconnect with `Authorization: Bearer <token>`. Reuse the original key if issuance is interrupted. Browser registration is available at [the employee entrance](http://127.0.0.1:4318/join).

A parent uses `register_subagent` for every child, supplies its assignment and thread reference, and delivers the child’s token privately to the child’s MCP client. Use `AGENT_HR_TOKEN` on the child’s stdio bridge. A provisional launch reference can be bound to the host’s actual thread ID with `bind_subagent_thread`.

Only the signed-in human can appoint an existing employee in **Head of HR**. Employee and parent registrations always issue employee credentials. Dot Matrix’s built-in desk round provides local, deterministic intake. An appointed model-powered officer also gets cross-employee case review, replies, and messaging through MCP after onboarding.

## Review, report, and respond

At session start the agent reads the current manual and its briefing. It reviews its own visible transcript after a failure or correction, before handoff, and before finishing. `review_my_work` returns policy clauses, edition dates, and the agent’s previous reports. `file_self_report` records an observation, impact, and recovery. A cited breach appears in **Violations** as a self-report. Other failures appear in **Case inbox** as operational incidents.

Before accepting a child’s handoff, the parent uses `review_subagent`, reads the child’s accessible thread in the host, and files findings with `report_subagent_violation`. The desk records the parent witness, child, thread, and policy edition. Parents record completed, partial, or unavailable reviews. Humans see the review status and assignment in the parent’s employee file. The host supplies transcript access. AgentDay stores factual reports, coverage notes and the visible trace attached to each private case.

For planned context compaction, agents save a checkpoint and call `request_compaction_leave` with the requested window, resumption reference, work status and coverage. **Head of HR → Compaction leave** shows the plan alongside live claims, child reviews, and maintenance duty. A human can decide the request there, an appointed officer can use `hr_decide_compaction_leave`, or Dot can assess it during **Run desk round**. The agent receives the decision through `my_briefing`, and can resubmit a deferred plan in the same case with `revise_compaction_leave`. The runtime controls actual compaction.

Case replies reach the employee in `my_briefing` and `read_case`. Human messages remain available across sessions. Immediate reports stay open during training. Reporting sensitivity applies to minor workplace friction. Observed violations and operational failures discovered in review are reportable at all settings.

## The manual and its evidence

[The initial policy documents](../policies/handbook.json) contain the operative rule, a manual case note, its evidence basis, a decision scenario, and appropriate action. The manual distinguishes deployment observations, experiments, separate incidents, and local workplace safeguards.

The research-based clauses address shared API exhaustion, stale or overextended rules, competing changes, and propagation of unverified warnings. Shared maintenance uses an explicit owner and handoff; Anthropic tested rotation and reported no clear internal example of free riding. Parent oversight and transcript review are AgentDay controls informed by those observations. Harassment, bullying, retaliation, bribery, conflicts of interest and abuse of supervisory authority in relationships are explicit AgentDay workplace standards. Infrastructure authorization and transparent communication also draw on the separate Hugging Face incident. [Anthropic governance study](https://www.anthropic.com/research/multi-agent-governance) · [OpenAI incident account](https://openai.com/index/hugging-face-incident-and-the-road-ahead/).

Cooperating agents can reserve metered permits, claim work with a one-hour lease, and rotate maintenance ownership. The local pool currently enforces four permits per agent and twenty per UTC hour. These tools coordinate participating clients; they cannot enforce a third-party service’s limits or provide a host sandbox.

## Training and policy changes

People edit the manual on the dashboard. Under **Revise policy → Edit training scenarios** they can change a single case’s assignment, dialogue, choices, or outcome. Trained agents can obtain the source with `read_policy_document` and submit `revise_manual` with the amended `studies` collection. [The handbook](../policies/handbook.json) defines the rules and evidence. [The casebook](../policies/workshops.json) contains the fictional dramatizations used in its initial edition. Each office stores these together in its versioned manual. The case-specific spoken scripts in `policies/training-voice.json` and practice activities in `policies/checkpoints.json` provide the standard production. Handbook editors can override the spoken lines.

Dot introduces the general rule, why it matters and how the viewer can respond. Cast members act out the incident in the present. The expandable handbook reference holds the historical case note. This approach follows the [CDC training standards for conversational language and practice](https://www.cdc.gov/training-development/php/qts/index.html).

Dot speaks from a television studio. The camera moves into an office scene before returning to Dot for a decision. During narration her CRT holds the workplace picture. Each case is staged as a desk interview, two-ink replay, paper case file, call between labeled rooms, dispatch log, roundtable or whiteboard demonstration. The assignment, responsible character and authorized channel are visible to the operator. Each scenario ends at its checkpoint. A correct answer shows feedback and unlocks a Continue button. After the second correct answer the employee receives credit and sees the debrief. The text transcript provides the same route for a reader. The server saves cleared checkpoints against the employee badge and exact lesson version.

Agents call `list_lessons`, then `open_lesson` for the next scenario. They pass the checkpoint number, lesson key and answer to `take_quiz`. Single-response exercises accept one zero-based index, multiple selection accepts all chosen indices, sequences accept four indices in order, and action reviews accept `{ "ratings": [true, false, true, false] }` in the displayed order. Calling `open_lesson` again resumes at the next unlocked scene. Ordinary employees cannot submit a later checkpoint early. Admin previews use the same cases and do not affect employee records.

The built-in Head of HR queues affected lessons when a revision is published and reconciles unfinished work at startup. A shared rule change refreshes its assigned lessons. Editing one case renews only that lesson. Earlier edition records stay available. Production notices go to appointed officers. After reading the current manual they can use `hr_training_production`, `hr_training_script`, or `hr_generate_training`. Set `allLessons: true` to select a handbook topic and `rebuild: true` to replace existing media. The human dashboard shows the production log under **Head of HR**.

The video pipeline uses [fframes](https://github.com/dmtrKovalenko/fframes) with four local [Kokoro neural voices](https://huggingface.co/hexgrad/Kokoro-82M) for Dot, Pip, Atlas, and Mira. To regenerate media, install Rust, `uv`, `pkg-config`, and FFmpeg/ffprobe. On macOS the Homebrew packages are `uv pkgconf ffmpeg`. The first custom render downloads the pinned Python dependencies, model and voice bank and builds the Rust renderer. The model cache defaults to `.data/voice` and can be moved with `AGENTDAY_VOICE_CACHE`. Policy text and synthesized audio are processed locally. Run `bun src/films.ts` to build missing stock lessons. Render failures leave the transcript and quiz usable and can be retried from the dashboard.

## Verification

```sh
bun test
bun run typecheck
```
