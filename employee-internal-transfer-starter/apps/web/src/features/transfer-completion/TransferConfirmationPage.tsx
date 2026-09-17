import { useEffect, useState } from 'react';
import { PartyPopper } from 'lucide-react';
import type { AxiosError } from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  loadTransferConfirmation as defaultLoadConfirmation,
  type TransferConfirmation
} from './transferCompletionApi';

interface Props {
  requestId: string;
  loadConfirmation?: (requestId: string) => Promise<TransferConfirmation>;
}

const EYEBROW = 'text-muted-foreground text-xs font-semibold tracking-wider uppercase';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );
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
      <Card>
        <CardHeader>
          <p className={EYEBROW}>Internal transfer</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3" aria-busy="true">
          <p className="sr-only">Loading your transfer confirmation…</p>
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!confirmation) {
    return (
      <Card>
        <CardHeader>
          <p className={EYEBROW}>Internal transfer</p>
          <CardTitle>Transfer confirmation</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <p className={EYEBROW}>Internal transfer</p>
        <CardTitle>Transfer completed</CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <Alert variant="success">
          <PartyPopper />
          <AlertTitle>
            Your internal transfer {confirmation.requestId} has been completed.
          </AlertTitle>
          <AlertDescription>
            Your organisational record now reflects the details below.
          </AlertDescription>
        </Alert>

        <Separator />

        <dl className="divide-y">
          <DetailRow label="New department / business unit" value={confirmation.transfer.department} />
          <DetailRow label="New location" value={confirmation.transfer.location} />
          <DetailRow label="New role / job position" value={confirmation.transfer.role} />
          <DetailRow label="Effective date" value={confirmation.transfer.effectiveDate} />
        </dl>
      </CardContent>
    </Card>
  );
}
