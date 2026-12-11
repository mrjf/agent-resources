import { modes } from "./domain";
import { z } from "zod";
import { evidenceIds } from "./evidence";
const short = z.string().trim().min(3).max(400);
export const projectClause = z.object({
  id: z.string().regex(/^PRJ-[0-9]{2,4}$/),
  title: z.string().trim().min(3).max(75),
  basis: z.enum([
    "Observed failure",
    "Documented requirement",
    "Proposed safeguard",
  ]),
  sources: z.array(short).min(1).max(12),
  finding: short,
  cause: short,
  comparison: z.enum(evidenceIds),
  relevance: short,
  rule: z.string().trim().min(10).max(600),
  trigger: short,
  owner: short,
  response: short,
  scenario: z.string().trim().min(10).max(330),
  action: z.string().trim().min(5).max(400),
});
export const proposalSchema = z
  .object({
    project: z.string().trim().min(1).max(120),
    monitoring: z
      .object({
        mode: z.enum(modes),
        rationale: short,
        cadence: short,
        reviewer: short,
        followUp: short,
      })
      .optional(),
    clauses: z.array(projectClause).min(1).max(12),
  })
  .refine(
    (p) => new Set(p.clauses.map((x) => x.id)).size === p.clauses.length,
    "Each clause needs a different PRJ identifier.",
  );
export type Proposal = z.infer<typeof proposalSchema>;

export const projectContext = projectClause.omit({
  id: true,
  title: true,
  rule: true,
  scenario: true,
  action: true,
});
