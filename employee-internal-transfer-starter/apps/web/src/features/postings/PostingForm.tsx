import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { get, patch, post, type Page, type Posting } from '@/lib/api';
import { ErrorNote, Loading, PageTitle } from '@/components/ui-bits';
import { useSession } from '@/features/auth/SessionProvider';

interface Named { id: string; name: string }
type Kind = 'MUST' | 'GOOD';
const sel = 'border-input bg-background h-9 w-full rounded-md border px-3 text-sm';

export function PostingForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user } = useSession();
  const isHr = !!user?.capabilities.some((c) => c === 'HR' || c === 'HRVP');
  const ref = useQuery({ queryKey: ['reference'], queryFn: () => get<{ departments: Named[]; locations: Named[]; roles: Named[] }>('/reference') });
  // Only the departments this person may post for (BR-004.1): a manager their own, HR the ones they serve.
  const me = useQuery({ queryKey: ['me'], queryFn: () => get<{ postableDepartments: Named[] }>('/me') });
  const allowed = me.data?.postableDepartments ?? [];
  const skills = useQuery({ queryKey: ['skills'], queryFn: () => get<Page<{ id: string; name: string }>>('/skills', { limit: 100 }) });
  const existing = useQuery({ queryKey: ['posting', id], enabled: !!id, queryFn: () => get<Posting>(`/job-postings/${id}`) });

  const [f, setF] = useState({ title: '', department: '', location: '', role: '', openings: 1, minExperienceYears: 0, maxExperienceYears: '', description: '', closingDate: '', hiringManagerCode: '' });
  const [picked, setPicked] = useState<Record<string, Kind>>({});

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setF({ title: p.title, department: p.department, location: p.location, role: p.role, openings: p.openings, minExperienceYears: p.minExperienceYears, maxExperienceYears: p.maxExperienceYears?.toString() ?? '', description: p.description, closingDate: p.closingDate, hiringManagerCode: p.hiringManager.employeeCode });
    setPicked({ ...Object.fromEntries(p.mustHaveSkills.map((s) => [s.name, 'MUST' as Kind])), ...Object.fromEntries(p.goodToHaveSkills.map((s) => [s.name, 'GOOD' as Kind])) });
  }, [existing.data]);

  // With only one choice (a manager's own department) fill it in and fix it.
  useEffect(() => {
    if (!id && allowed.length === 1 && !f.department) setF((cur) => ({ ...cur, department: allowed[0]!.name }));
  }, [allowed, id, f.department]);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const cycle = (name: string) => setPicked((c) => {
    const next = { ...c };
    if (!c[name]) next[name] = 'MUST'; else if (c[name] === 'MUST') next[name] = 'GOOD'; else delete next[name];
    return next;
  });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        title: f.title, department: f.department, location: f.location, role: f.role, openings: Number(f.openings),
        minExperienceYears: Number(f.minExperienceYears), maxExperienceYears: f.maxExperienceYears === '' ? null : Number(f.maxExperienceYears),
        mustHaveSkills: Object.keys(picked).filter((k) => picked[k] === 'MUST'), goodToHaveSkills: Object.keys(picked).filter((k) => picked[k] === 'GOOD'),
        description: f.description, closingDate: f.closingDate, ...(isHr && f.hiringManagerCode ? { hiringManagerCode: f.hiringManagerCode } : {})
      };
      return id ? patch(`/job-postings/${id}`, body) : post('/job-postings', body);
    },
    onSuccess: () => { void qc.invalidateQueries(); nav('/postings'); }
  });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  if (ref.isPending || me.isPending || (id && existing.isPending)) return <Loading />;
  if (!allowed.length) return <ErrorNote error={{ response: { data: { message: 'You cannot post jobs: only a manager (for their own department) or HR (for the departments they serve) can.' } } }} />;

  return (
    <>
      <PageTitle title={id ? `Edit ${id}` : 'New job posting'} hint="Saved as a draft. Publish it from the list when you are ready." />
      <form onSubmit={submit}>
        <Card><CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label htmlFor="t">Title</Label><Input id="t" required value={f.title} onChange={set('title')} /></div>
          <div><Label htmlFor="d">Department</Label>
            {allowed.length === 1
              ? <Input id="d" value={f.department} readOnly disabled title="Managers post for their own department" />
              : <select id="d" required className={sel} value={f.department} onChange={set('department')}><option value="" />{allowed.map((d) => <option key={d.id}>{d.name}</option>)}</select>}</div>
          <div><Label htmlFor="l">Location</Label>
            <select id="l" required className={sel} value={f.location} onChange={set('location')}><option value="" />{ref.data?.locations.map((d) => <option key={d.id}>{d.name}</option>)}</select></div>
          <div><Label htmlFor="r">Role</Label>
            <select id="r" required className={sel} value={f.role} onChange={set('role')}><option value="" />{ref.data?.roles.map((d) => <option key={d.id}>{d.name}</option>)}</select></div>
          <div><Label htmlFor="o">Openings</Label><Input id="o" type="number" min={1} required value={f.openings} onChange={set('openings')} /></div>
          <div><Label htmlFor="mn">Minimum experience (years)</Label><Input id="mn" type="number" min={0} step="0.5" value={f.minExperienceYears} onChange={set('minExperienceYears')} /></div>
          <div><Label htmlFor="mx">Maximum experience (optional)</Label><Input id="mx" type="number" min={0} step="0.5" value={f.maxExperienceYears} onChange={set('maxExperienceYears')} /></div>
          <div><Label htmlFor="c">Closing date</Label><Input id="c" type="date" required value={f.closingDate} onChange={set('closingDate')} /></div>
          {isHr && <div><Label htmlFor="h">Hiring manager’s employee code</Label><Input id="h" placeholder="e.g. E020 (needed when HR posts)" value={f.hiringManagerCode} onChange={set('hiringManagerCode')} /></div>}
          <div className="sm:col-span-2"><Label htmlFor="ds">Description</Label><Textarea id="ds" value={f.description} onChange={set('description')} /></div>
          <div className="sm:col-span-2">
            <Label>Skills — click once for “must have”, again for “good to have”, again to remove</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {skills.data?.items.map((s) => (
                <button type="button" key={s.id} onClick={() => cycle(s.name)}>
                  <Badge variant={picked[s.name] === 'MUST' ? 'default' : picked[s.name] === 'GOOD' ? 'success' : 'outline'} className="cursor-pointer px-3 py-1">
                    {s.name}{picked[s.name] === 'MUST' ? ' · must' : picked[s.name] === 'GOOD' ? ' · good' : ''}
                  </Badge>
                </button>
              ))}
            </div>
          </div>
        </CardContent></Card>
        <div className="mt-4 flex items-center gap-2">
          <Button type="submit" disabled={save.isPending}>Save draft</Button>
          <Button type="button" variant="ghost" onClick={() => nav('/postings')}>Cancel</Button>
        </div>
        <div className="mt-4"><ErrorNote error={save.error} /></div>
      </form>
    </>
  );
}
