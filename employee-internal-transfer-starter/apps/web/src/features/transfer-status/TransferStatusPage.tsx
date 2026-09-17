import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CircleDashed, CircleSlash, Clock, FileText, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import {
  loadTransferRequests as defaultLoadRequests,
  loadTransferStatus as defaultLoadStatus,
  type StatusView,
  type TransferSummary
} from './transferStatusApi';
import { overallStatusLabel, stageLabel, stageStatusLabel } from './statusLabels';

interface Props {
  loadRequests?: () => Promise<TransferSummary[]>;
  loadStatus?: (requestId: string) => Promise<StatusView>;
  onViewConfirmation?: (requestId: string) => void;
}

const STAGE_PRESENTATION: Record<string, { icon: typeof Clock; line: string; text: string }> = {
  COMPLETED: { icon: CheckCircle2, line: 'border-l-success', text: 'text-success' },
  PENDING: { icon: Clock, line: 'border-l-warning', text: 'text-warning' },
  FAILED: { icon: TriangleAlert, line: 'border-l-destructive', text: 'text-destructive' },
  NOT_REQUIRED: { icon: CircleSlash, line: 'border-l-border', text: 'text-muted-foreground' },
  NOT_STARTED: { icon: CircleDashed, line: 'border-l-border', text: 'text-muted-foreground' }
};

export function TransferStatusPage({
  loadRequests = defaultLoadRequests,
  loadStatus = defaultLoadStatus,
  onViewConfirmation
}: Props) {
  const [requests, setRequests] = useState<TransferSummary[]>([]);
  const [selected, setSelected] = useState<StatusView | null>(null);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setRequests(await loadRequests());
    } catch {
      setMessage('Your transfer requests could not be loaded. Please try again.');
    } finally {
      setLoaded(true);
    }
  }, [loadRequests]);

  useEffect(() => { void refresh(); }, [refresh]);

  const open = async (requestId: string) => {
    setMessage('');
    try {
      setSelected(await loadStatus(requestId));
    } catch {
      setMessage('That transfer request could not be loaded. Please try again.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Internal transfer
        </p>
        <CardTitle>Transfer progress</CardTitle>
        {!selected && <CardDescription>Track the transfer requests you have raised.</CardDescription>}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {message && (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        {!selected && (
          <>
            {loaded && requests.length === 0 && (
              <div className="text-muted-foreground flex flex-col items-center gap-2 py-8 text-center">
                <FileText className="size-8" />
                <p>You have no internal transfer requests yet.</p>
              </div>
            )}

            {requests.length > 0 && (
              <ul className="flex flex-col gap-3">
                {requests.map((item) => (
                  <li
                    key={item.requestId}
                    className="hover:bg-accent/40 flex flex-col gap-3 rounded-lg border p-4 transition-colors sm:flex-row sm:items-center"
                  >
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{item.requestId}</span>
                        <Badge variant="secondary">{overallStatusLabel(item.overallStatus)}</Badge>
                      </div>
                      <p className="text-muted-foreground text-sm">
                        {item.proposedDepartment}, {item.proposedLocation} ({item.proposedRole}),
                        effective {item.effectiveDate}
                      </p>
                    </div>
                    <Button type="button" variant="outline" onClick={() => void open(item.requestId)}>
                      View {item.requestId}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {selected && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold">{selected.requestId}</h2>
              <Badge variant={selected.overallStatus === 'COMPLETED' ? 'success' : 'secondary'}>
                {overallStatusLabel(selected.overallStatus)}
              </Badge>
            </div>

            <Separator />

            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Journey</h3>
              <ol className="flex flex-col gap-2">
                {selected.stages.map((item) => {
                  const presentation = STAGE_PRESENTATION[item.status] ?? STAGE_PRESENTATION.NOT_STARTED;
                  const Icon = presentation.icon;
                  return (
                    <li
                      key={item.stage}
                      data-status={item.status}
                      className={cn(
                        'bg-muted/40 flex items-center justify-between gap-4 rounded-md border-l-4 px-4 py-3',
                        presentation.line
                      )}
                    >
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <Icon className={cn('size-4 shrink-0', presentation.text)} />
                        {stageLabel(item.stage)}
                      </span>
                      <span className="text-muted-foreground text-sm">
                        {stageStatusLabel(item.status)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Pending with</h3>
              {selected.pendingActions.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  There are no outstanding actions on this request.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {selected.pendingActions.map((action) => (
                    <li
                      key={`${action.stakeholder}-${action.action}`}
                      className="bg-primary/5 flex flex-wrap items-center gap-2 rounded-md px-4 py-2.5 text-sm"
                    >
                      <Badge>{action.stakeholder}</Badge>
                      <span className="text-muted-foreground">{action.action}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="flex flex-wrap gap-2">
              {selected.overallStatus === 'COMPLETED' && onViewConfirmation && (
                <Button type="button" onClick={() => onViewConfirmation(selected.requestId)}>
                  <CheckCircle2 className="size-4" />
                  View completion confirmation
                </Button>
              )}
              <Button type="button" variant="ghost" onClick={() => setSelected(null)}>
                <ArrowLeft className="size-4" />
                Back to my requests
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
