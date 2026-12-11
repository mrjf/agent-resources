// POSIX shell quoting also handles checkouts whose paths contain apostrophes.
export const shellArgument = (s: string) =>
  "'" + s.replaceAll("'", "'\\''") + "'";
export function setupPrompt(cli: string) {
  return (
    "Set up AgentDay for this project. Run bun " +
    shellArgument(cli) +
    " setup in the project root, then follow .agentday/SETUP.md to investigate past failures, draft the project manual, and send me the approval link."
  );
}

export const publicSetupPrompt =
  "Follow https://github.com/mrjf/agent-resources/blob/main/SETUP.md to set up AgentDay in this project, connect our agents to its reporting tools, investigate our project history for coordination failures, and bring me an evidence-backed handbook, monitoring plan, and training scenarios to approve.";
