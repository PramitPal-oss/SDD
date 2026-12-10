import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { format, addDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Combobox } from '@/components/ui/combobox';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Field } from '@/components/ui/field';
import { get, patch, post, type Page, type Posting } from '@/lib/api';
import { ErrorNote, Loading, PageTitle } from '@/components/ui-bits';
import { useSession } from '@/features/auth/SessionProvider';

interface Named { id: string; name: string }
const today = () => format(new Date(), 'yyyy-MM-dd');
const tomorrow = () => format(addDays(new Date(), 1), 'yyyy-MM-dd');

interface Form {
  department: string; location: string; role: string; openings: string; minExperienceYears: string; maxExperienceYears: string;
  description: string; closingDate: string; hiringManagerCode: string; mustHaveSkills: string[]; goodToHaveSkills: string[];
}
type Errors = Partial<Record<keyof Form, string>>;

/** The same rules the API applies (job-posting spec), checked before sending so each field says what is wrong. */
function validate(f: Form, needsHiringManager: boolean): Errors {
  const e: Errors = {};
  if (!f.department) e.department = 'Choose a department.';
  if (!f.role) e.role = 'Choose a role.';
  if (!f.location) e.location = 'Choose a location.';
  const openings = Number(f.openings);
  if (!Number.isInteger(openings) || openings < 1) e.openings = 'At least one opening, as a whole number.';
  const min = Number(f.minExperienceYears);
  if (f.minExperienceYears === '' || Number.isNaN(min) || min < 0) e.minExperienceYears = 'Zero or more years.';
  if (f.maxExperienceYears !== '') {
    const max = Number(f.maxExperienceYears);
    if (Number.isNaN(max) || max < 0) e.maxExperienceYears = 'Zero or more years, or leave it empty.';
    else if (!e.minExperienceYears && max < min) e.maxExperienceYears = 'Cannot be less than the minimum.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.closingDate)) e.closingDate = 'Choose a closing date.';
  else if (f.closingDate <= today()) e.closingDate = 'The closing date must be after today.';
  if (!f.mustHaveSkills.length) e.mustHaveSkills = 'Add at least one must-have skill.';
  if (f.mustHaveSkills.some((s) => f.goodToHaveSkills.includes(s))) e.goodToHaveSkills = 'A skill cannot be both must-have and good-to-have.';
  if (needsHiringManager && !f.hiringManagerCode.trim()) e.hiringManagerCode = 'HR must name the hiring manager.';
  return e;
}

export function PostingForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user } = useSession();
  const isHr = !!user?.capabilities.some((c) => c === 'HR' || c === 'HRVP');
  const ref = useQuery({ queryKey: ['reference'], queryFn: () => get<{ departments: Named[]; locations: Named[]; roles: Named[] }>('/reference') });
  // Only the departments this person may post for (BR-004.1): a manager their own, HR the ones they serve.
  const me = useQuery({ queryKey: ['me'], queryFn: () => get<{ postableDepartments: Named[]; department: string; capabilities: string[] }>('/me') });
  const allowed = me.data?.postableDepartments ?? [];
  const skills = useQuery({ queryKey: ['skills'], queryFn: () => get<Page<Named>>('/skills') });
  const existing = useQuery({ queryKey: ['posting', id], enabled: !!id, queryFn: () => get<Posting>(`/job-postings/${id}`) });

  const [f, setF] = useState<Form>({ department: '', location: '', role: '', openings: '1', minExperienceYears: '0', maxExperienceYears: '', description: '', closingDate: '', hiringManagerCode: '', mustHaveSkills: [], goodToHaveSkills: [] });
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setF({ department: p.department, location: p.location, role: p.role, openings: String(p.openings), minExperienceYears: String(p.minExperienceYears),
      maxExperienceYears: p.maxExperienceYears?.toString() ?? '', description: p.description, closingDate: p.closingDate, hiringManagerCode: p.hiringManager.employeeCode,
      mustHaveSkills: p.mustHaveSkills.map((s) => s.name), goodToHaveSkills: p.goodToHaveSkills.map((s) => s.name) });
  }, [existing.data]);

  // With only one choice (a manager's own department) fill it in and fix it.
  useEffect(() => {
    if (!id && allowed.length === 1 && !f.department) setF((cur) => ({ ...cur, department: allowed[0]!.name }));
  }, [allowed, id, f.department]);

  // HR names the hiring manager, unless they are posting for a department they manage themselves.
  const isOwnManagedDept = !!me.data?.capabilities.includes('MANAGER') && f.department === me.data?.department;
  const needsHiringManager = isHr && !isOwnManagedDept;
  const errors = useMemo(() => (submitted ? validate(f, needsHiringManager) : {}), [f, submitted, needsHiringManager]);
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setF((cur) => ({ ...cur, [k]: v }));

  const skillNames = (skills.data?.items ?? []).map((s) => s.name);
  // A skill already in one list is shown, but cannot be picked, in the other.
  const blockedForGood = Object.fromEntries(f.mustHaveSkills.map((s) => [s, 'in must-have']));
  const blockedForMust = Object.fromEntries(f.goodToHaveSkills.map((s) => [s, 'in good-to-have']));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        department: f.department, location: f.location, role: f.role, openings: Number(f.openings),
        minExperienceYears: Number(f.minExperienceYears), maxExperienceYears: f.maxExperienceYears === '' ? null : Number(f.maxExperienceYears),
        mustHaveSkills: f.mustHaveSkills, goodToHaveSkills: f.goodToHaveSkills, description: f.description, closingDate: f.closingDate,
        ...(needsHiringManager ? { hiringManagerCode: f.hiringManagerCode.trim() } : {})
      };
      return id ? patch(`/job-postings/${id}`, body) : post('/job-postings', body);
    },
    onSuccess: () => { void qc.invalidateQueries(); nav('/postings'); }
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!Object.keys(validate(f, needsHiringManager)).length) save.mutate();
  };

  if (ref.isPending || me.isPending || (id && existing.isPending)) return <Loading />;
  if (!allowed.length) return <ErrorNote error={{ response: { data: { message: 'You cannot post jobs: only a manager (for their own department) or HR (for the departments they serve) can.' } } }} />;
  const options = (items: Named[]) => items.map((d) => ({ value: d.name, label: d.name }));
  const errorCount = Object.keys(errors).length;

  return (
    <>
      <PageTitle title={id ? `Edit ${id}` : 'New job posting'} hint="Saved as a draft. Publish it from the list when you are ready." />
      <form onSubmit={submit} noValidate>
        <Card><CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Role" htmlFor="r" error={errors.role}>
            <Combobox id="r" aria-label="Role" value={f.role} onChange={set('role')} options={options(ref.data?.roles ?? [])}
              placeholder="Choose a role" searchPlaceholder="Search roles…" emptyMessage="No role matches." />
          </Field>
          <Field label="Department" htmlFor="d" error={errors.department} hint={allowed.length === 1 ? 'Managers post for their own department.' : undefined}>
            {allowed.length === 1
              ? <Input id="d" value={f.department} readOnly disabled />
              : <Combobox id="d" aria-label="Department" value={f.department} onChange={set('department')} options={options(allowed)}
                  placeholder="Choose a department" searchPlaceholder="Search departments…" emptyMessage="No department matches." />}
          </Field>
          <Field label="Location" htmlFor="l" error={errors.location}>
            <Combobox id="l" aria-label="Location" value={f.location} onChange={set('location')} options={options(ref.data?.locations ?? [])}
              placeholder="Choose a location" searchPlaceholder="Search locations…" emptyMessage="No location matches." />
          </Field>
          <Field label="Openings" htmlFor="o" error={errors.openings}>
            <Input id="o" type="number" min={1} step={1} value={f.openings} onChange={(e) => set('openings')(e.target.value)} aria-invalid={!!errors.openings} />
          </Field>
          <Field label="Minimum experience (years)" htmlFor="mn" error={errors.minExperienceYears}>
            <Input id="mn" type="number" min={0} step="0.5" value={f.minExperienceYears} onChange={(e) => set('minExperienceYears')(e.target.value)} aria-invalid={!!errors.minExperienceYears} />
          </Field>
          <Field label="Maximum experience (optional)" htmlFor="mx" error={errors.maxExperienceYears}>
            <Input id="mx" type="number" min={0} step="0.5" value={f.maxExperienceYears} onChange={(e) => set('maxExperienceYears')(e.target.value)} aria-invalid={!!errors.maxExperienceYears} />
          </Field>
          <Field label="Closing date" htmlFor="c" error={errors.closingDate}>
            <DatePicker id="c" value={f.closingDate} onChange={set('closingDate')} minDate={tomorrow()} aria-label="Closing date" />
          </Field>
          {needsHiringManager && (
            <Field label="Hiring manager’s employee code" htmlFor="h" error={errors.hiringManagerCode} hint="An active manager in the chosen department, for example E020.">
              <Input id="h" value={f.hiringManagerCode} onChange={(e) => set('hiringManagerCode')(e.target.value)} aria-invalid={!!errors.hiringManagerCode} />
            </Field>
          )}
          <Field label="Must-have skills" htmlFor="must" error={errors.mustHaveSkills} hint="Count for 70% of the match. At least one is needed." className="sm:col-start-1">
            <MultiCombobox id="must" aria-label="Must-have skills" options={skillNames} value={f.mustHaveSkills} onChange={set('mustHaveSkills')}
              unavailable={blockedForMust} invalid={!!errors.mustHaveSkills} placeholder="Choose must-have skills" searchPlaceholder="Search skills…" emptyMessage="No skill matches." />
          </Field>
          <Field label="Good-to-have skills" htmlFor="good" error={errors.goodToHaveSkills} hint="Count for 30% of the match. Optional.">
            <MultiCombobox id="good" aria-label="Good-to-have skills" options={skillNames} value={f.goodToHaveSkills} onChange={set('goodToHaveSkills')}
              unavailable={blockedForGood} invalid={!!errors.goodToHaveSkills} placeholder="Choose good-to-have skills" searchPlaceholder="Search skills…" emptyMessage="No skill matches." />
          </Field>
          <Field label="Description" htmlFor="ds" className="sm:col-span-2">
            <Textarea id="ds" rows={4} value={f.description} onChange={(e) => set('description')(e.target.value)} placeholder="What the role involves, the team, and anything an applicant should know." />
          </Field>
        </CardContent></Card>
        {errorCount > 0 && <Alert variant="destructive" className="mt-4"><AlertDescription>Please fix the {errorCount === 1 ? 'highlighted field' : `${errorCount} highlighted fields`}.</AlertDescription></Alert>}
        <div className="mt-4 flex items-center gap-2">
          <Button type="submit" disabled={save.isPending}>Save draft</Button>
          <Button type="button" variant="ghost" onClick={() => nav('/postings')}>Cancel</Button>
        </div>
        <div className="mt-4"><ErrorNote error={save.error} /></div>
      </form>
    </>
  );
}
