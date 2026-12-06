import { computeMatch } from './match.js';

const s = (n: string) => ({ id: n, name: n });
const base = { employeeExperienceYears: 5, minExperienceYears: 3 };

describe('match percentage', () => {
  it('weights must-have 70 and good-to-have 30 (2 of 3 and 1 of 2 gives 62)', () => {
    const r = computeMatch({ ...base, mustHave: [s('a'), s('b'), s('c')], goodToHave: [s('x'), s('y')], employeeSkillIds: new Set(['a', 'b', 'x']) });
    expect(r.percent).toBe(62);
  });

  it('scores on must-have alone when there are no good-to-have skills', () => {
    expect(computeMatch({ ...base, mustHave: [s('a'), s('b')], goodToHave: [], employeeSkillIds: new Set(['a']) }).percent).toBe(50);
  });

  it('gives 0 for an employee with no skills and 100 for a full match', () => {
    expect(computeMatch({ ...base, mustHave: [s('a')], goodToHave: [s('b')], employeeSkillIds: new Set() }).percent).toBe(0);
    expect(computeMatch({ ...base, mustHave: [s('a')], goodToHave: [s('b')], employeeSkillIds: new Set(['a', 'b']) }).percent).toBe(100);
  });

  it('treats experience as a flag only', () => {
    const low = computeMatch({ ...base, employeeExperienceYears: 1, mustHave: [s('a')], goodToHave: [], employeeSkillIds: new Set(['a']) });
    expect(low.percent).toBe(100);
    expect(low.experienceMet).toBe(false);
    expect(computeMatch({ ...base, employeeExperienceYears: 3, mustHave: [s('a')], goodToHave: [], employeeSkillIds: new Set(['a']) }).experienceMet).toBe(true);
  });

  it('lists matched and missing skills', () => {
    const r = computeMatch({ ...base, mustHave: [s('a'), s('b')], goodToHave: [s('c')], employeeSkillIds: new Set(['a', 'c']) });
    expect(r.matched.map((x) => x.id)).toEqual(['a', 'c']);
    expect(r.missing.map((x) => x.id)).toEqual(['b']);
  });
});
