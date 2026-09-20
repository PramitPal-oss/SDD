import { useEffect, useMemo, useRef, useState } from 'react';
import { UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import {
  loadEmployeeProfile as defaultLoadProfile,
  loadOwnProfile as defaultLoadOwnProfile,
  searchVisibleEmployees as defaultSearchVisible,
  type AccessBasis,
  type EmployeeOrgProfile,
  type VisibleEmployeePage
} from './employeeDirectoryApi';

interface Props {
  loadOwnProfile?: () => Promise<EmployeeOrgProfile>;
  searchVisibleEmployees?: (search: string) => Promise<VisibleEmployeePage>;
  loadEmployeeProfile?: (employeeId: string) => Promise<EmployeeOrgProfile>;
}

const BASIS_LABEL: Record<AccessBasis, string> = {
  SELF: 'Your own record',
  MANAGER: 'You are the reporting manager',
  HR: 'You are the assigned HR',
  HRVP: 'You are the HR Vice President for this department',
  CRO: 'Organisation-level authority'
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

function OrgMapping({ profile }: { profile: EmployeeOrgProfile }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      <Field label="Employee ID" value={profile.employeeId} />
      <Field label="Corporate email" value={profile.email} />
      <Field label="Location" value={profile.location.name} />
      <Field label="Department / business unit" value={profile.department.name} />
      <Field label="Role / designation" value={profile.role.name} />
      <Field label="Employment status" value={profile.employmentStatus} />
      <Field
        label="Reporting manager"
        value={profile.reportingManager ? `${profile.reportingManager.name} (${profile.reportingManager.employeeId})` : 'Not assigned'}
      />
      <Field
        label="Assigned HR"
        value={profile.assignedHr ? `${profile.assignedHr.name} (${profile.assignedHr.employeeId})` : 'Not assigned'}
      />
      <Field
        label="Assigned HRVP"
        value={profile.assignedHrvp ? `${profile.assignedHrvp.name} (${profile.assignedHrvp.employeeId})` : 'Not assigned'}
      />
    </dl>
  );
}

/**
 * Employee details.
 *
 * The lookup is searched on the server, because an organisation-level authority may see every
 * employee and an imported organisation has hundreds. Nothing here is an authorisation control:
 * opening a record the viewer has no relationship with is refused by the API, not by this screen.
 */
export function EmployeeDetailsPage({
  loadOwnProfile = defaultLoadOwnProfile,
  searchVisibleEmployees = defaultSearchVisible,
  loadEmployeeProfile = defaultLoadProfile
}: Props) {
  const [own, setOwn] = useState<EmployeeOrgProfile | null>(null);
  const [page, setPage] = useState<VisibleEmployeePage | null>(null);
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [selected, setSelected] = useState<EmployeeOrgProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const debouncedSearch = useDebouncedValue(search);
  const detailsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    loadOwnProfile()
      .then((profile) => { if (active) setOwn(profile); })
      .catch(() => { /* a viewer with no employee record still gets the lookup below */ })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadOwnProfile]);

  useEffect(() => {
    let active = true;
    setSearching(true);
    searchVisibleEmployees(debouncedSearch)
      .then((result) => { if (active) setPage(result); })
      .catch(() => { if (active) setPage({ employees: [], total: 0, truncated: false }); })
      .finally(() => { if (active) setSearching(false); });
    return () => { active = false; };
  }, [searchVisibleEmployees, debouncedSearch]);

  useEffect(() => {
    if (!loading && !own && page && page.total === 0) {
      setMessage('No employee information is available for your portal account.');
    }
  }, [loading, own, page]);

  /**
   * The opened record renders below a list that can be a screenful tall, so bring it into view.
   * Focus follows the scroll, so a keyboard or screen-reader user lands on the record as well.
   */
  useEffect(() => {
    const card = detailsRef.current;
    if (!selected || !card) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    card.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    card.focus?.({ preventScroll: true });
  }, [selected]);

  const open = async (employeeId: string) => {
    setMessage('');
    setSelectedId(employeeId);
    try {
      setSelected(await loadEmployeeProfile(employeeId));
    } catch {
      setSelected(null);
      setMessage('That employee record is not available to you.');
    }
  };

  // The viewer's own record is never a "colleague" entry.
  const others = useMemo(
    () => (page?.employees ?? []).filter((entry) => entry.accessBasis !== 'SELF'),
    [page]
  );

  const lookupOptions = useMemo<ComboboxOption[]>(
    () => others.map((entry) => ({
      value: entry.employeeId,
      label: `${entry.name} (${entry.employeeId})`,
      description: `${entry.role.name} · ${entry.department.name} · ${entry.location.name}`
    })),
    [others]
  );

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading employee details">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {own && (
        <Card>
          <CardHeader>
            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              My organisational mapping
            </p>
            <CardTitle>{own.name}</CardTitle>
            <CardDescription>{BASIS_LABEL.SELF}</CardDescription>
          </CardHeader>
          <CardContent>
            <OrgMapping profile={own} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Employees you are responsible for</CardTitle>
          <CardDescription>
            You can open an employee record when you are their reporting manager, their assigned HR
            or HRVP, or an organisation-level authority.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="employee-lookup">Find an employee</Label>
            <Combobox
              id="employee-lookup"
              aria-label="Find an employee"
              value={selectedId}
              onChange={(employeeId) => void open(employeeId)}
              options={lookupOptions}
              onSearchChange={setSearch}
              loading={searching}
              placeholder="Search the employees you are responsible for"
              searchPlaceholder="Search by name, employee ID, department or location…"
              emptyMessage="No employee matches that search."
              footnote={
                page?.truncated
                  ? `Showing ${others.length} of ${page.total} employees. Keep typing to narrow the list.`
                  : undefined
              }
            />
          </div>

          {others.length === 0 && !searching && (
            <p className="text-muted-foreground text-sm">
              You are not responsible for any other employee records.
            </p>
          )}

          {others.slice(0, 10).map((entry) => (
            <div key={entry.employeeId} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
              <UserRound className="text-muted-foreground size-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {entry.name} <span className="text-muted-foreground">({entry.employeeId})</span>
                </p>
                <p className="text-muted-foreground truncate text-xs">
                  {entry.role.name} · {entry.department.name} · {entry.location.name}
                </p>
              </div>
              <Badge variant="outline">{BASIS_LABEL[entry.accessBasis]}</Badge>
              <Button variant="secondary" size="sm" onClick={() => void open(entry.employeeId)}>
                View details
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {selected && (
        <Card ref={detailsRef} tabIndex={-1} className="scroll-mt-28 outline-none">
          <CardHeader>
            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              Employee details
            </p>
            <CardTitle>{selected.name}</CardTitle>
            <CardDescription>{BASIS_LABEL[selected.accessBasis]}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Separator />
            <OrgMapping profile={selected} />
          </CardContent>
        </Card>
      )}

      {message && (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
