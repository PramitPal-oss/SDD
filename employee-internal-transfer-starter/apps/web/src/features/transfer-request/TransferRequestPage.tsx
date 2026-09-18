import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import type { AxiosError } from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { CurrentDetailsPanel } from './CurrentDetailsPanel';
import {
  loadTransferOptions as defaultLoadOptions,
  submitTransferRequest as defaultSubmit,
  type CreateTransferRequestInput,
  type CreatedTransferRequest,
  type FieldErrorDetail,
  type ReferenceOption,
  type TransferOptions
} from './transferRequestApi';

interface Props {
  loadOptions?: () => Promise<TransferOptions>;
  submitTransferRequest?: (input: CreateTransferRequestInput) => Promise<CreatedTransferRequest>;
  onSubmitted?: (request: CreatedTransferRequest) => void;
}

const EMPTY_ASSIGNMENT = {
  departmentId: '',
  locationId: '',
  jobPositionId: '',
  employeeId: '',
  employeeName: '',
  departmentName: '',
  locationName: '',
  jobPositionName: '',
  reportingManagerName: null,
  assignedHrName: null,
  assignedHrvpName: null,
  employmentStatus: ''
};

const EMPTY_OPTIONS: TransferOptions = {
  departments: [],
  locations: [],
  jobPositions: [],
  currentAssignment: EMPTY_ASSIGNMENT
};

const UNCHANGED_MESSAGE =
  'A transfer must change at least one of location, department or role or job position. You have selected your current assignment.';

/** Reference data becomes combobox options; the current value is marked so it is recognisable. */
function toOptions(reference: ReferenceOption[], currentId: string): ComboboxOption[] {
  return reference.map((option) => ({
    value: option.id,
    label: option.name,
    description: option.id === currentId ? 'Your current assignment' : undefined
  }));
}

function todayIsoDate(): string {
  const now = new Date();
  // Local date parts, never toISOString(): a UTC conversion can move the day backwards.
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function TransferRequestPage({
  loadOptions = defaultLoadOptions,
  submitTransferRequest = defaultSubmit,
  onSubmitted
}: Props) {
  const [options, setOptions] = useState<TransferOptions>(EMPTY_OPTIONS);
  const [form, setForm] = useState({
    proposedDepartmentId: '',
    proposedLocationId: '',
    proposedJobPositionId: '',
    effectiveDate: '',
    reason: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrorDetail[]>([]);
  const [created, setCreated] = useState<CreatedTransferRequest | null>(null);

  useEffect(() => {
    let active = true;
    loadOptions()
      .then((loaded) => { if (active) setOptions(loaded); })
      .catch(() => { if (active) setMessage('Transfer options could not be loaded. Please try again.'); });
    return () => { active = false; };
  }, [loadOptions]);

  const set = (field: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  // A response without the current assignment simply cannot trigger the client-side check; the
  // backend refuses an unchanged assignment regardless.
  const currentAssignment = options.currentAssignment ?? EMPTY_ASSIGNMENT;
  const unchangedAssignment =
    Boolean(currentAssignment.departmentId) &&
    form.proposedDepartmentId === currentAssignment.departmentId &&
    form.proposedLocationId === currentAssignment.locationId &&
    form.proposedJobPositionId === currentAssignment.jobPositionId;

  const departmentOptions = useMemo(
    () => toOptions(options.departments, currentAssignment.departmentId),
    [options.departments, currentAssignment.departmentId]
  );
  const locationOptions = useMemo(
    () => toOptions(options.locations, currentAssignment.locationId),
    [options.locations, currentAssignment.locationId]
  );
  const jobPositionOptions = useMemo(
    () => toOptions(options.jobPositions, currentAssignment.jobPositionId),
    [options.jobPositions, currentAssignment.jobPositionId]
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setMessage('');
    setFieldErrors([]);

    if (!form.proposedDepartmentId || !form.proposedLocationId || !form.proposedJobPositionId || !form.effectiveDate) {
      setMessage('Complete all required fields before submitting the transfer request.');
      return;
    }

    // Client-side courtesy only: the backend refuses an unchanged assignment as well, and a
    // database constraint refuses it after that.
    if (unchangedAssignment) {
      setMessage(UNCHANGED_MESSAGE);
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreateTransferRequestInput = {
        proposedDepartmentId: form.proposedDepartmentId,
        proposedLocationId: form.proposedLocationId,
        proposedJobPositionId: form.proposedJobPositionId,
        effectiveDate: form.effectiveDate,
        ...(form.reason.trim() ? { reason: form.reason.trim() } : {})
      };
      const result = await submitTransferRequest(payload);
      setCreated(result);
      onSubmitted?.(result);
    } catch (caught) {
      const error = caught as AxiosError<{ code?: string; message?: string; errors?: FieldErrorDetail[] }>;
      const details = error.response?.data?.errors ?? [];
      setFieldErrors(details);
      if (details.length) return;
      const status = error.response?.status;
      if (status === 409) setMessage(error.response?.data?.message ?? 'An active internal transfer request already exists.');
      else if (status === 401 || status === 403) setMessage('Your session does not permit initiating an internal transfer.');
      else setMessage('The transfer request could not be submitted. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <Card>
        <CardHeader>
          <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            Internal transfer
          </p>
          <CardTitle>Transfer request submitted</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Alert variant="success">
            <CheckCircle2 />
            <AlertTitle>Reference {created.requestId}</AlertTitle>
            <AlertDescription>Current status: {created.status}.</AlertDescription>
          </Alert>
          <p className="text-muted-foreground text-sm">
            Your manager will review the request next. Track progress from your transfer history.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Internal transfer
        </p>
        <CardTitle>Request an internal transfer</CardTitle>
        <CardDescription>
          Your current organisational details are shown below. Select where you would like to move to.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        {/* BR-030: the employee sees the details they are transferring from. */}
        <CurrentDetailsPanel assignment={currentAssignment} />

        <form onSubmit={submit} className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="proposed-department">Proposed department / business unit</Label>
              <Combobox
                id="proposed-department"
                aria-label="Proposed department / business unit"
                value={form.proposedDepartmentId}
                onChange={set('proposedDepartmentId')}
                options={departmentOptions}
                disabled={submitting}
                placeholder="Select a department"
                searchPlaceholder="Search departments…"
                emptyMessage="No department matches that search."
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="proposed-location">Proposed location</Label>
              <Combobox
                id="proposed-location"
                aria-label="Proposed location"
                value={form.proposedLocationId}
                onChange={set('proposedLocationId')}
                options={locationOptions}
                disabled={submitting}
                placeholder="Select a location"
                searchPlaceholder="Search locations…"
                emptyMessage="No location matches that search."
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="proposed-role">Proposed role / job position</Label>
              <Combobox
                id="proposed-role"
                aria-label="Proposed role / job position"
                value={form.proposedJobPositionId}
                onChange={set('proposedJobPositionId')}
                options={jobPositionOptions}
                disabled={submitting}
                placeholder="Select a role"
                searchPlaceholder="Search roles…"
                emptyMessage="No role matches that search."
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="effective-date">Effective date</Label>
              <DatePicker
                id="effective-date"
                aria-label="Effective date"
                value={form.effectiveDate}
                onChange={set('effectiveDate')}
                disabled={submitting}
                // BUS-RULE-007: today or later. The server revalidates it.
                minDate={todayIsoDate()}
                placeholder="Select an effective date"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="transfer-reason">Reason for transfer (optional)</Label>
            <Textarea
              id="transfer-reason"
              maxLength={1000}
              value={form.reason}
              disabled={submitting}
              onChange={(event) => set('reason')(event.target.value)}
            />
          </div>

          {unchangedAssignment && (
            <Alert variant="destructive">
              <AlertTitle>This is not a transfer</AlertTitle>
              <AlertDescription>{UNCHANGED_MESSAGE}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={submitting || unchangedAssignment} className="self-start">
            <Send className="size-4" />
            {submitting ? 'Submitting…' : 'Submit transfer request'}
          </Button>
        </form>

        {message && (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        {fieldErrors.length > 0 && (
          <Alert variant="destructive">
            <AlertTitle>Correct these details</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {fieldErrors.map((error, index) => (
                  <li key={`${error.field}-${index}`}>{error.message}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
