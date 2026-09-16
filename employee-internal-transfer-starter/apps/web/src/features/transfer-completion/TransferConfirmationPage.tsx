import { useEffect, useState } from 'react';
import type { AxiosError } from 'axios';
import {
  loadTransferConfirmation as defaultLoadConfirmation,
  type TransferConfirmation
} from './transferCompletionApi';

interface Props {
  requestId: string;
  loadConfirmation?: (requestId: string) => Promise<TransferConfirmation>;
}

export function TransferConfirmationPage({
  requestId,
  loadConfirmation = defaultLoadConfirmation
}: Props) {
  const [confirmation, setConfirmation] = useState<TransferConfirmation | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadConfirmation(requestId)
      .then((result) => { if (active) { setConfirmation(result); setMessage(''); } })
      .catch((caught) => {
        if (!active) return;
        const error = caught as AxiosError<{ message?: string }>;
        const status = error.response?.status;
        if (status === 409) setMessage('This transfer is not yet completed. You can follow its progress from your transfer history.');
        else if (status === 403 || status === 401) setMessage('You are not authorised to view this transfer confirmation.');
        else if (status === 404) setMessage('That transfer request could not be found.');
        else setMessage('The transfer confirmation could not be loaded. Please try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestId, loadConfirmation]);

  if (loading) {
    return (
      <section className="card">
        <p className="eyebrow">Internal transfer</p>
        <p>Loading your transfer confirmation…</p>
      </section>
    );
  }

  if (!confirmation) {
    return (
      <section className="card">
        <p className="eyebrow">Internal transfer</p>
        <h1>Transfer confirmation</h1>
        <p role="alert" className="result">{message}</p>
      </section>
    );
  }

  return (
    <section className="card">
      <p className="eyebrow">Internal transfer</p>
      <h1>Transfer completed</h1>
      <p className="result">
        Your internal transfer <strong>{confirmation.requestId}</strong> has been completed.
      </p>

      <dl>
        <dt>New department / business unit</dt>
        <dd>{confirmation.transfer.department}</dd>
        <dt>New location</dt>
        <dd>{confirmation.transfer.location}</dd>
        <dt>New role / job position</dt>
        <dd>{confirmation.transfer.role}</dd>
        <dt>Effective date</dt>
        <dd>{confirmation.transfer.effectiveDate}</dd>
      </dl>
    </section>
  );
}
