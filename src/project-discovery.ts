import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
export function evidenceIndex(root: string) {
  const files: string[] = [],
    skip = new Set([
      ".git",
      "node_modules",
      ".data",
      ".dist",
      ".agentday",
      "target",
      "vendor",
      "build",
      "dist",
      ".venv",
      ".next",
      "coverage",
    ]);
  function visit(dir: string, depth: number) {
    if (depth > 7 || files.length >= 350) return;
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (files.length >= 350) break;
      if (
        skip.has(e.name) ||
        e.isSymbolicLink() ||
        (dir === ".claude" && e.name === "worktrees")
      )
        continue;
      const name = dir ? dir + "/" + e.name : e.name;
      if (e.isDirectory()) {
        if (
          !e.name.startsWith(".") ||
          [".agents", ".claude", ".github", ".codex"].includes(e.name)
        )
          visit(name, depth + 1);
      } else if (
        /(^|\/)(SKILL\.md|AGENTS\.md|CLAUDE\.md|CODEOWNERS|README\.md|CONTRIBUTING\.md|CHANGELOG\.md)$|(?:incident|postmortem|retrospective|runbook|regression)|^\.github\/workflows\//i.test(
          name,
        ) &&
        !/\.env|\.key$/.test(name)
      )
        files.push(name);
    }
  }
  visit("", 0);
  const git = spawnSync(
    "git",
    [
      "-C",
      root,
      "log",
      "-n",
      "40",
      "-i",
      "-E",
      "--grep=fix|regress|revert|incident|rollback|postmortem|race|handoff",
      "--format=%h %ad %s",
      "--date=short",
      "--",
      ".",
    ],
    { encoding: "utf8", timeout: 8000 },
  );
  const history = git.status === 0 ? git.stdout.trim() : "";
  return (
    "# Project evidence index\n\nStart with the relevant records below. Inspect their contents before drafting.\n\n## Instructions, skills and incident records\n\n" +
    (files
      .sort()
      .map((v) => "- " + v)
      .join("\n") || "No matching files were found during the bounded scan.") +
    "\n\n## Corrective history to investigate\n\n" +
    (history ||
      "No matching local Git history was available. Mark the limit in the proposal.") +
    "\n"
  );
}
