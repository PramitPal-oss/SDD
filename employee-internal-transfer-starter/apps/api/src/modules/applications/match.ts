export interface SkillRef { id: string; name: string }

export interface MatchInput {
  mustHave: SkillRef[];
  goodToHave: SkillRef[];
  employeeSkillIds: Set<string>;
  employeeExperienceYears: number;
  minExperienceYears: number;
}

export interface MatchResult {
  percent: number;
  experienceMet: boolean;
  matched: SkillRef[];
  missing: SkillRef[];
  mustMatched: number;
}

const coverage = (wanted: SkillRef[], have: Set<string>): number =>
  wanted.length === 0 ? 0 : wanted.filter((s) => have.has(s.id)).length / wanted.length;

/**
 * BR-005.3: 70% must-have coverage + 30% good-to-have coverage, rounded to a whole number. A posting with no
 * good-to-have skills scores on must-have alone. Experience is a check against the minimum, never part of the score.
 */
export function computeMatch(input: MatchInput): MatchResult {
  const must = coverage(input.mustHave, input.employeeSkillIds) * 100;
  const good = coverage(input.goodToHave, input.employeeSkillIds) * 100;
  const score = input.goodToHave.length === 0 ? must : 0.7 * must + 0.3 * good;
  const all = [...input.mustHave, ...input.goodToHave];
  return {
    percent: Math.round(score),
    experienceMet: input.employeeExperienceYears >= input.minExperienceYears,
    matched: all.filter((s) => input.employeeSkillIds.has(s.id)),
    missing: all.filter((s) => !input.employeeSkillIds.has(s.id)),
    mustMatched: input.mustHave.filter((s) => input.employeeSkillIds.has(s.id)).length
  };
}
