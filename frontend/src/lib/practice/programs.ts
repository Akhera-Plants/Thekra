/**
 * «تخفَّف» view helpers. LOCAL ONLY: nothing here builds a request that names the user's sin.
 */
import {
  addDays,
  currentStage,
  isPeopleRight,
  pathFor,
  stagesFor,
  summary,
  type CheckIn,
  type LocalDate,
  type Path,
  type ProgramSummary,
  type SinProgram,
  type Stage,
} from '@thekra/practice-core';
import type { PracticeCatalog, SinProgramCommon, SinProgramEntry } from '@/lib/types/practice';
import { SIN_RETURN_VERSE } from './make-up';

export const SUMMARY_DAYS = 30;
export const RECENT_CHECKINS = 7;

/**
 * Every evidence id of every program, every stage, the after-fall content and the return after a fall, sorted. The page asks
 * `/practice/evidence` for this whole set, so the request is identical for every visitor and never
 * tells the server which program is open (roadmap §0.1).
 */
export function allProgramEvidenceIds(sinPrograms: PracticeCatalog['sinPrograms']): string[] {
  const ids = new Set<string>([SIN_RETURN_VERSE]);
  for (const program of sinPrograms.programs) for (const id of program.evidence) ids.add(id);
  for (const stage of Object.values(sinPrograms.common.stages)) for (const id of stage.evidence ?? []) ids.add(id);
  for (const id of sinPrograms.common.afterFall.evidence ?? []) ids.add(id);
  return [...ids].sort();
}

/**
 * Gradual only when the catalog allows it for this sin AND the user said leaving at once is very hard. Never for people's
 * rights, whatever the catalog says.
 */
export function chosenPath(entry: SinProgramEntry, veryHard: boolean): Path {
  return pathFor(entry.gradualAllowed && veryHard && !isPeopleRight(entry));
}

export interface ProgramView {
  stage: Stage;
  stageIndex: number;
  stageCount: number;
  stageSince: LocalDate;
  stages: readonly Stage[];
  summary: ProgramSummary;
  today: CheckIn | null;
  recent: CheckIn[];
}

export function programView(program: SinProgram, today: LocalDate): ProgramView {
  const info = currentStage(program, today);
  const stages = stagesFor(program.category);
  return {
    stage: info.stage,
    stageIndex: info.index,
    stageCount: stages.length,
    stageSince: info.since,
    stages,
    summary: summary(program, addDays(today, -(SUMMARY_DAYS - 1)), today),
    today: program.checkIns.find((c) => c.date === today) ?? null,
    recent: program.checkIns
      .filter((c) => c.date <= today)
      .slice(-RECENT_CHECKINS)
      .reverse(),
  };
}

/** «ما ورد فيها»: the program's texts, then the current stage's, each once. */
export function programTextIds(entry: SinProgramEntry, common: SinProgramCommon, stage: Stage): string[] {
  return [...new Set([...entry.evidence, ...(common.stages[stage].evidence ?? [])])];
}
