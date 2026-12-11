import type { ActivityKind, Answer } from "./checkpoints";
export function matches(kind: ActivityKind, answer: Answer, solution: Answer) {
  if (kind === "multiple" && Array.isArray(answer) && Array.isArray(solution))
    return (
      answer.length === solution.length &&
      new Set(answer).size === answer.length &&
      answer.every((i) => solution.includes(i))
    );
  if (kind === "single" && Array.isArray(answer))
    return answer.length === 1 && answer[0] === solution;
  return JSON.stringify(answer) === JSON.stringify(solution);
}
