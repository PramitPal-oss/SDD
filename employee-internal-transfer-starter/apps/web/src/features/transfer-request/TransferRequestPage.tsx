import { useEffect, useState, type FormEvent } from 'react';
import type { AxiosError } from 'axios';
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

  const update = (field: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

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
      <section className="card">
        <p className="eyebrow">Internal transfer</p>
        <h1>Transfer request submitted</h1>
        <p className="result">
          Your request reference is <strong>{created.requestId}</strong>. Current status: {created.status}.
        </p>
        <p>Your manager will review the request next. Track progress from your transfer history.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <p className="eyebrow">Internal transfer</p>
      <h1>Request an internal transfer</h1>
      <p>Select where you would like to move to. Your current role details are taken from your employee record.</p>

      <form onSubmit={submit}>
        <label htmlFor="proposed-department">Proposed department / business unit</label>
        <select id="proposed-department" value={form.proposedDepartmentId} disabled={submitting} onChange={update('proposedDepartmentId')}>
          <option value="">Select a department</option>
          {options.departments.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>

        <label htmlFor="proposed-location">Proposed location</label>
        <select id="proposed-location" value={form.proposedLocationId} disabled={submitting} onChange={update('proposedLocationId')}>
          <option value="">Select a location</option>
          {options.locations.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>

        <label htmlFor="proposed-role">Proposed role / job position</label>
        <select id="proposed-role" value={form.proposedJobPositionId} disabled={submitting} onChange={update('proposedJobPositionId')}>
          <option value="">Select a role</option>
          {options.jobPositions.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>

        <label htmlFor="effective-date">Effective date</label>
        <input id="effective-date" type="date" value={form.effectiveDate} disabled={submitting} onChange={update('effectiveDate')} />

        <label htmlFor="transfer-reason">Reason for transfer (optional)</label>
        <textarea id="transfer-reason" maxLength={1000} value={form.reason} disabled={submitting} onChange={update('reason')} />

        <button type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit transfer request'}</button>
      </form>

      {message && <p role="alert" className="result">{message}</p>}
      {fieldErrors.length > 0 && (
        <div role="alert" className="validation-errors">
          <h2>Correct these details</h2>
          <ul>{fieldErrors.map((error, index) => <li key={`${error.field}-${index}`}>{error.message}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
