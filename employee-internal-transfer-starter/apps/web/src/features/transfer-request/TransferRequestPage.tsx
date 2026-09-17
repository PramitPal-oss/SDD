import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import type { AxiosError } from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import {
  loadTransferOptions as defaultLoadOptions,
  submitTransferRequest as defaultSubmit,
  type CreateTransferRequestInput,
  type CreatedTransferRequest,
  type FieldErrorDetail,
  type TransferOptions
} from './transferRequestApi';

interface Props {
  loadOptions?: () => Promise<TransferOptions>;
  submitTransferRequest?: (input: CreateTransferRequestInput) => Promise<CreatedTransferRequest>;
  onSubmitted?: (request: CreatedTransferRequest) => void;
}

const EMPTY_OPTIONS: TransferOptions = { departments: [], locations: [], jobPositions: [] };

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

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setMessage('');
    setFieldErrors([]);

    if (!form.proposedDepartmentId || !form.proposedLocationId || !form.proposedJobPositionId || !form.effectiveDate) {
      setMessage('Complete all required fields before submitting the transfer request.');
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
          Select where you would like to move to. Your current role details are taken from your
          employee record.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="proposed-department">Proposed department / business unit</Label>
              <Select
                value={form.proposedDepartmentId}
                onValueChange={set('proposedDepartmentId')}
                disabled={submitting}
              >
                <SelectTrigger id="proposed-department" aria-label="Proposed department / business unit">
                  <SelectValue placeholder="Select a department" />
                </SelectTrigger>
                <SelectContent>
                  {options.departments.map((option) => (
                    <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="proposed-location">Proposed location</Label>
              <Select
                value={form.proposedLocationId}
                onValueChange={set('proposedLocationId')}
                disabled={submitting}
              >
                <SelectTrigger id="proposed-location" aria-label="Proposed location">
                  <SelectValue placeholder="Select a location" />
                </SelectTrigger>
                <SelectContent>
                  {options.locations.map((option) => (
                    <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="proposed-role">Proposed role / job position</Label>
              <Select
                value={form.proposedJobPositionId}
                onValueChange={set('proposedJobPositionId')}
                disabled={submitting}
              >
                <SelectTrigger id="proposed-role" aria-label="Proposed role / job position">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {options.jobPositions.map((option) => (
                    <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="effective-date">Effective date</Label>
              <Input
                id="effective-date"
                type="date"
                value={form.effectiveDate}
                disabled={submitting}
                onChange={(event) => set('effectiveDate')(event.target.value)}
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

          <Button type="submit" disabled={submitting} className="self-start">
            <Send className="size-4" />
            {submitting ? 'Submitting…' : 'Submit transfer request'}
          </Button>
        </form>

        {message && (
          <Alert variant="destructive" className="mt-5">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        {fieldErrors.length > 0 && (
          <Alert variant="destructive" className="mt-5">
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
