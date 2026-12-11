import { reviewCycles } from "./review-cycles";
import { findings, improvementPlans } from "./performance";
import type { Manual } from "./manual";
import { badgeNumber, children } from "./enrollment";
import { leaveQueue } from "./compaction";
import { approvedBasics, projectDraft } from "./project-manual";
import type { Violation } from "./manual";
import type { HeadOfHRStudio } from "./films";

export function lessonCatalog(manual: Manual, status: (key: string) => string) {
  return manual.curriculum().map((u) => ({
    id: u.id,
    ruleId: u.ruleId,
    key: u.key,
    title: u.title,
    section: u.section,
    assignment: u.study.assignment,
    owner: u.lead,
    channel: u.channel,
    filmStatus: status(u.key),
  }));
}
export function officeView(
  manual: Manual,
  options: {
    setupPrompt: string;
    projectName: string | null;
    demo: boolean;
    endpoint: string;
    bridge: string;
    productions: ReturnType<HeadOfHRStudio["jobs"]>;
  },
  status: (key: string) => string,
) {
  const store = manual.store;
  return {
    ...options,
    projectDraft: projectDraft(store),
    projectBasics: approvedBasics(store),
    cases: store.cases(),
    reviewCycles: reviewCycles(store),
    performanceFindings: findings(store),
    improvementPlans: improvementPlans(store),
    compactionLeave: leaveQueue(manual),
    agents: store.agents().map((a) => ({
      ...a,
      officer: manual.officer(a.id),
      badge: badgeNumber(a.id),
      children: children(store, a.id),
      progress: manual.progress(a.id),
    })),
    mode: store.mode(),
    violations: store.db.query<Violation, []>("SELECT * FROM violations").all(),
    revision: manual.revision(),
    history: manual.history(),
    lessons: lessonCatalog(manual, status),
    duty: manual.dutyOwner()?.name ?? null,
  };
}
