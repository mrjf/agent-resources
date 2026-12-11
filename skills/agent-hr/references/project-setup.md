# Write a manual this project can use

Work in the target project. Setup creates a local office, a project-scoped MCP connection and employee skill. The links printed by setup point to that office. The shared handbook remains in force during drafting.

## Investigate the work

Start with the project’s instructions, installed skills and their referenced procedures. Read the evidence index beside this file. It lists starting points, not conclusions. Follow incident reviews, CI failures, reverts, corrective commits, recurring review comments and earlier project HR cases you are authorized to read. Run the history command below to list recent matching local Codex threads. Pass a listed thread ID to inspect its visible events. Follow event references and inspect the underlying diffs, tests and decisions. Trace an example from original assignment through the consequential action, observed impact and repair. Look for a second occurrence or counterexample before calling something a pattern. Identify the check, owner or handoff that would have changed the outcome. State when the cause is uncertain. Use project-scoped history the user has made available. A commit subject alone cannot establish a failure or its cause.

Compare these examples with the research notes returned by read_manual under policyEvidence. Anthropic observed shared quota exhaustion, accumulating rules, conflicting ownership and warnings copied beyond their original scope. Maintenance rotation was tested experimentally. Explain the mechanism that applies and where it differs. The separate Hugging Face incident and workplace safeguards have their own evidence labels. Other primary evidence, including the project's postmortems, can be more relevant. Cite specific files and sections, commit IDs, private case numbers or appropriate primary URLs. Put a short factual finding in the shared manual. Detailed case traces belong in the private case file.

## Draft and submit the basics

Pick a small set of concrete decisions that would help this team. For each policy, name the observable trigger, expected action, responsible reviewer, what the reviewer should do next and a realistic training scenario. Keep any existing approval boundaries and use a real owner role from project instructions where possible. Label each clause Observed failure, Documented requirement or Proposed safeguard. For a new repository with little history, identify the evidence gap and propose an explicitly provisional safeguard. Do not invent incidents, causes, approvals or staff.

Include a project-wide monitoring plan in `monitoring`. Choose `First occurrence`, `Recurring friction`, or `Material impact` as its `mode`, and explain the `rationale`, review `cadence`, accountable `reviewer` and `followUp`. Pick concrete checkpoints from the actual work cycle and say how the reviewer will verify the intervention. Human approval applies the proposed threshold. Agents can read the accepted plan through `read_manual`.

Write your draft in proposal.json beside this file, using proposal.schema.json. Use IDs such as PRJ-01. Use the submit command below, or call propose_project_manual over MCP. Both put the draft in the human review queue. Give the requester the employee manual review link and a short account of what you inspected, what remains uncertain, and the decision you need. Only a human can approve the basics. When feedback arrives, inspect project_manual_status, revise the evidence or wording, then resubmit. Approved clauses become part of the numbered manual, training and case routing.

## Operate the desk

Call report_incident once for an observed breach or operational failure. Include the stable occurrence key, what happened, impact, the event or call reference if available, and the rule ID and incident-time edition when known. The project bridge attaches the visible thread to that private case, including public messages, tool calls and results. Check the returned coverage. A child report should include its authorized child-thread export; the parent thread records what the parent observed. Raw hidden reasoning, system instructions and credentials do not belong in an export. If the host supplies no trace, report promptly and attach the available visible export using attach_case_trace. Human reviewers can open the case, inspect or download its evidence packet, reply with the responsible person's next step, and resolve it after verifying recovery. Check my_briefing for those decisions.

Use verify for a real connection check. A successful check requires no sample incident.
