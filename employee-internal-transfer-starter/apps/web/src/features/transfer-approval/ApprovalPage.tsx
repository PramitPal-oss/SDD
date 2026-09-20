import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Inbox, X } from 'lucide-react';
import type { AxiosError } from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  approveRequest as defaultApprove,
  loadApprovalView as defaultLoadView,
  loadPendingApprovals as defaultLoadPending,
  rejectRequest as defaultReject,
  APPROVAL_ROUTE_LABELS,
  type ApprovalRoute,
  type ApprovalView,
  type DecisionResult,
  type PendingApproval
} from './approvalApi';

/** Short wording for a queue entry; the full sentence is shown on the opened request. */
const ROUTE_BADGE: Record<ApprovalRoute, string> = {
  STANDARD: 'Employee transfer',
  MANAGER_TRANSFER: 'Manager transfer',
  HR_TRANSFER: 'HR transfer'
};

const routeLabel = (route: ApprovalRoute | undefined, labels: Record<string, string>) =>
  (route && labels[route]) || '';

/** A banner carries the tone of its outcome: an approval reads as success, anything else as an alert. */
type Notice = { text: string; tone: 'success' | 'destructive' };

const problem = (text: string): Notice => ({ text, tone: 'destructive' });

/**
 * The final approver in a route leaves nobody for the request to be pending with, so the API
 * returns `pendingWith: null` with an APPROVED status. That case needs its own sentence rather
 * than an interpolation, which would otherwise read "pending with null".
 */
function decisionNotice(requestId: string, result: DecisionResult): Notice {
  if (result.requestStatus === 'REJECTED') return problem(`${requestId} has been rejected.`);
  return result.pendingWith
    ? { text: `${requestId} approved and is now pending with ${result.pendingWith}.`, tone: 'success' }
    : { text: `${requestId} is now fully approved. No further approval is needed.`, tone: 'success' };
}

interface Props {
  loadPendingApprovals?: () => Promise<PendingApproval[]>;
  loadApprovalView?: (requestId: string) => Promise<ApprovalView>;
  approveRequest?: (requestId: string, comment?: string) => Promise<DecisionResult>;
  rejectRequest?: (requestId: string, comment: string) => Promise<DecisionResult>;
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[180px_1fr] sm:gap-4">
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export function ApprovalPage({
  loadPendingApprovals = defaultLoadPending,
  loadApprovalView = defaultLoadView,
  approveRequest = defaultApprove,
  rejectRequest = defaultReject
}: Props) {
  const [pending, setPending] = useState<PendingApproval[]>([]);
  const [selected, setSelected] = useState<ApprovalView | null>(null);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState<Notice | null>(null);
  const [busyAction, setBusyAction] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [loaded, setLoaded] = useState(false);
  const busy = busyAction !== null;

  const refresh = useCallback(async () => {
    try {
      setPending(await loadPendingApprovals());
    } catch {
      setMessage(problem('Pending approvals could not be loaded. Please try again.'));
    } finally {
      setLoaded(true);
    }
  }, [loadPendingApprovals]);

  useEffect(() => { void refresh(); }, [refresh]);

  const open = async (requestId: string) => {
    setMessage(null);
    setComment('');
    try {
      setSelected(await loadApprovalView(requestId));
    } catch {
      setMessage(problem('That transfer request could not be opened.'));
    }
  };

  const decide = async (decision: 'APPROVE' | 'REJECT') => {
    if (!selected || busy) return;
    if (decision === 'REJECT' && comment.trim().length === 0) {
      setMessage(problem('A decision comment is required to reject a transfer request.'));
      return;
    }
    setBusyAction(decision);
    setMessage(null);
    try {
      const result = decision === 'APPROVE'
        ? await approveRequest(selected.requestId, comment.trim() || undefined)
        : await rejectRequest(selected.requestId, comment.trim());
      setMessage(decisionNotice(selected.requestId, result));
      setSelected(null);
      setComment('');
      await refresh();
    } catch (caught) {
      const error = caught as AxiosError<{ message?: string }>;
      const status = error.response?.status;
      if (status === 409) {
        setMessage(problem(error.response?.data?.message ?? 'Request is not available for approval.'));
        setSelected(null);
        await refresh();
      } else if (status === 403 || status === 401) {
        setMessage(
          problem(error.response?.data?.message ?? 'You are not authorised to action this request.')
        );
      } else {
        setMessage(problem('The decision could not be recorded. Please try again.'));
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Approvals
        </p>
        <CardTitle>Internal transfer approvals</CardTitle>
        {!selected && (
          <CardDescription>Transfer requests waiting for your decision.</CardDescription>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {message && (
          <Alert variant={message.tone}>
            {message.tone === 'success' && <CheckCircle2 />}
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {loaded && pending.length === 0 && !selected && (
          <div className="text-muted-foreground flex flex-col items-center gap-2 py-8 text-center">
            <Inbox className="size-8" />
            <p>No transfer requests are waiting for your action.</p>
          </div>
        )}

        {!selected && pending.length > 0 && (
          <ul className="flex flex-col gap-3">
            {pending.map((item) => (
              <li
                key={item.requestId}
                className="hover:bg-accent/40 flex flex-col gap-3 rounded-lg border p-4 transition-colors sm:flex-row sm:items-center"
              >
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{item.requestId}</span>
                    <Badge variant="secondary">{item.employeeName}</Badge>
                    {routeLabel(item.approvalRoute, ROUTE_BADGE) && (
                      <Badge variant="outline">{routeLabel(item.approvalRoute, ROUTE_BADGE)}</Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {item.proposedDepartment}, {item.proposedLocation} ({item.proposedRole}),
                    effective {item.effectiveDate}
                  </p>
                </div>
                <Button type="button" variant="outline" onClick={() => void open(item.requestId)}>
                  Review {item.requestId}
                </Button>
              </li>
            ))}
          </ul>
        )}

        {selected && (
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="text-lg font-semibold">{selected.requestId}</h2>
              <p className="text-muted-foreground text-sm">
                {selected.employee.name} ({selected.employee.employeeId})
              </p>
              {/* Why this request reached this approver, and which stage follows. */}
              {routeLabel(selected.approvalRoute, APPROVAL_ROUTE_LABELS) && (
                <p className="text-muted-foreground mt-1 text-sm">
                  {routeLabel(selected.approvalRoute, APPROVAL_ROUTE_LABELS)}
                </p>
              )}
            </div>

            <Separator />

            <dl className="divide-y">
              <DetailRow label="Current">
                {selected.employee.currentDepartment} · {selected.employee.currentLocation} ·{' '}
                {selected.employee.currentRole}
              </DetailRow>
              <DetailRow label="Proposed">
                {selected.proposedTransfer.department} · {selected.proposedTransfer.location} ·{' '}
                {selected.proposedTransfer.role}
              </DetailRow>
              <DetailRow label="Effective date">{selected.proposedTransfer.effectiveDate}</DetailRow>
              {/* The employee's organisational mapping, so the decision is made with context. */}
              {selected.employee.currentManager && (
                <DetailRow label="Reporting manager">{selected.employee.currentManager}</DetailRow>
              )}
              {selected.employee.assignedHr && (
                <DetailRow label="Assigned HR">{selected.employee.assignedHr}</DetailRow>
              )}
              {selected.proposedTransfer.reason && (
                <DetailRow label="Employee reason">{selected.proposedTransfer.reason}</DetailRow>
              )}
              {selected.managerApprovalCompleted && (
                <DetailRow label="Manager approval">
                  <Badge variant="success">Completed</Badge>
                </DetailRow>
              )}
              {selected.hrApprovalCompleted && (
                <DetailRow label="HR validation">
                  <Badge variant="success">Completed</Badge>
                </DetailRow>
              )}
            </dl>

            <div className="flex flex-col gap-2">
              <Label htmlFor="decision-comment">Decision comment (required to reject)</Label>
              <Textarea
                id="decision-comment"
                maxLength={1000}
                value={comment}
                disabled={busy}
                onChange={(event) => setComment(event.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={busy} onClick={() => void decide('APPROVE')}>
                <Check className="size-4" />
                {busyAction === 'APPROVE' ? 'Submitting…' : 'Approve'}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() => void decide('REJECT')}
              >
                <X className="size-4" />
                {busyAction === 'REJECT' ? 'Submitting…' : 'Reject'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => { setSelected(null); setMessage(null); }}
              >
                <ArrowLeft className="size-4" />
                Back
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
