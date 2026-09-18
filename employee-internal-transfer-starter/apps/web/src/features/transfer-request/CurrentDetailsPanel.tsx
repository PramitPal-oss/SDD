import { UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { CurrentAssignment } from './transferRequestApi';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
        {label}
      </dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

/**
 * The employee's current organisational details, shown on the transfer form itself.
 *
 * BR-029 and BR-030: the mapping must be visible wherever employee details are applicable, and the
 * transfer form is where it matters most — this is what the employee is choosing to change *from*.
 * An unassigned relationship is stated rather than left blank, so a gap in master data is visible
 * instead of looking like a rendering fault.
 */
export function CurrentDetailsPanel({ assignment }: { assignment: CurrentAssignment }) {
  if (!assignment.employeeId) return null;

  return (
    <section
      aria-labelledby="current-details-heading"
      className="bg-muted/40 flex flex-col gap-4 rounded-lg border p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <UserRound className="text-muted-foreground size-4 shrink-0" />
        <h3 id="current-details-heading" className="text-sm font-semibold">
          Your current details
        </h3>
        <span className="text-muted-foreground text-sm">
          {assignment.employeeName} ({assignment.employeeId})
        </span>
        <Badge variant="outline" className="ml-auto">
          {assignment.employmentStatus}
        </Badge>
      </div>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Current location" value={assignment.locationName} />
        <Field label="Current department" value={assignment.departmentName} />
        <Field label="Current role" value={assignment.jobPositionName} />
        <Field label="Reporting manager" value={assignment.reportingManagerName ?? 'Not assigned'} />
        <Field label="Assigned HR" value={assignment.assignedHrName ?? 'Not assigned'} />
        <Field label="Assigned HRVP" value={assignment.assignedHrvpName ?? 'Not assigned'} />
      </dl>
    </section>
  );
}
