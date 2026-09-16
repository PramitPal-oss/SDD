import { useCallback, useEffect, useState } from 'react';
import type { AxiosError } from 'axios';
import {
  approveRequest as defaultApprove,
  loadApprovalView as defaultLoadView,
  loadPendingApprovals as defaultLoadPending,
  rejectRequest as defaultReject,
  type ApprovalView,
  type DecisionResult,
  type PendingApproval
} from './approvalApi';

interface Props {
  loadPendingApprovals?: () => Promise<PendingApproval[]>;
  loadApprovalView?: (requestId: string) => Promise<ApprovalView>;
  approveRequest?: (requestId: string, comment?: string) => Promise<DecisionResult>;
  rejectRequest?: (requestId: string, comment: string) => Promise<DecisionResult>;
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
  const [message, setMessage] = useState('');
  const [busyAction, setBusyAction] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [loaded, setLoaded] = useState(false);
  const busy = busyAction !== null;

  const refresh = useCallback(async () => {
    try {
      setPending(await loadPendingApprovals());
    } catch {
      setMessage('Pending approvals could not be loaded. Please try again.');
    } finally {
      setLoaded(true);
    }
  }, [loadPendingApprovals]);

  useEffect(() => { void refresh(); }, [refresh]);

  const open = async (requestId: string) => {
    setMessage('');
    setComment('');
    try {
      setSelected(await loadApprovalView(requestId));
    } catch {
      setMessage('That transfer request could not be opened.');
    }
  };

  const decide = async (decision: 'APPROVE' | 'REJECT') => {
    if (!selected || busy) return;
    if (decision === 'REJECT' && comment.trim().length === 0) {
      setMessage('A decision comment is required to reject a transfer request.');
      return;
    }
    setBusyAction(decision);
    setMessage('');
    try {
      const result = decision === 'APPROVE'
        ? await approveRequest(selected.requestId, comment.trim() || undefined)
        : await rejectRequest(selected.requestId, comment.trim());
      setMessage(
        result.requestStatus === 'REJECTED'
          ? `${selected.requestId} has been rejected.`
          : `${selected.requestId} approved and is now pending with ${result.pendingWith}.`
      );
      setSelected(null);
      setComment('');
      await refresh();
    } catch (caught) {
      const error = caught as AxiosError<{ message?: string }>;
      const status = error.response?.status;
      if (status === 409) {
        setMessage(error.response?.data?.message ?? 'Request is not available for approval.');
        setSelected(null);
        await refresh();
      } else if (status === 403 || status === 401) {
        setMessage(error.response?.data?.message ?? 'You are not authorised to action this request.');
      } else {
        setMessage('The decision could not be recorded. Please try again.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section className="card">
      <p className="eyebrow">Approvals</p>
      <h1>Internal transfer approvals</h1>

      {message && <p role="alert" className="result">{message}</p>}

      {loaded && pending.length === 0 && !selected && (
        <p>No transfer requests are waiting for your action.</p>
      )}

      {!selected && pending.length > 0 && (
        <ul className="approval-list">
          {pending.map((item) => (
            <li key={item.requestId}>
              <strong>{item.requestId}</strong> — {item.employeeName} → {item.proposedDepartment}, {item.proposedLocation} ({item.proposedRole}), effective {item.effectiveDate}
              <button type="button" onClick={() => void open(item.requestId)}>Review {item.requestId}</button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="approval-detail">
          <h2>{selected.requestId}</h2>
          <p>{selected.employee.name} ({selected.employee.employeeId})</p>
          <dl>
            <dt>Current</dt>
            <dd>{selected.employee.currentDepartment} · {selected.employee.currentLocation} · {selected.employee.currentRole}</dd>
            <dt>Proposed</dt>
            <dd>{selected.proposedTransfer.department} · {selected.proposedTransfer.location} · {selected.proposedTransfer.role}</dd>
            <dt>Effective date</dt>
            <dd>{selected.proposedTransfer.effectiveDate}</dd>
            {selected.proposedTransfer.reason && (<><dt>Employee reason</dt><dd>{selected.proposedTransfer.reason}</dd></>)}
            {selected.managerApprovalCompleted && (<><dt>Manager approval</dt><dd>Completed</dd></>)}
          </dl>

          <label htmlFor="decision-comment">Decision comment (required to reject)</label>
          <textarea id="decision-comment" maxLength={1000} value={comment} disabled={busy} onChange={(event) => setComment(event.target.value)} />

          <button type="button" disabled={busy} onClick={() => void decide('APPROVE')}>{busyAction === 'APPROVE' ? 'Submitting…' : 'Approve'}</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => void decide('REJECT')}>{busyAction === 'REJECT' ? 'Submitting…' : 'Reject'}</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => { setSelected(null); setMessage(''); }}>Back</button>
        </div>
      )}
    </section>
  );
}
