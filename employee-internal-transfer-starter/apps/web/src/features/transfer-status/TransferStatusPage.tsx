import { useCallback, useEffect, useState } from 'react';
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
    <section className="card">
      <p className="eyebrow">Internal transfer</p>
      <h1>Transfer progress</h1>

      {message && <p role="alert" className="result">{message}</p>}

      {!selected && (
        <>
          {loaded && requests.length === 0 && <p>You have no internal transfer requests yet.</p>}
          {requests.length > 0 && (
            <ul className="transfer-list">
              {requests.map((item) => (
                <li key={item.requestId}>
                  <strong>{item.requestId}</strong> — {item.proposedDepartment}, {item.proposedLocation} ({item.proposedRole}), effective {item.effectiveDate}
                  <span className="status-chip">{overallStatusLabel(item.overallStatus)}</span>
                  <button type="button" onClick={() => void open(item.requestId)}>View {item.requestId}</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {selected && (
        <div className="transfer-progress">
          <h2>{selected.requestId}</h2>
          <p className="result">{overallStatusLabel(selected.overallStatus)}</p>

          <h3>Journey</h3>
          <ol className="journey">
            {selected.stages.map((item) => (
              <li key={item.stage} data-status={item.status}>
                <span>{stageLabel(item.stage)}</span>
                <span>{stageStatusLabel(item.status)}</span>
              </li>
            ))}
          </ol>

          <h3>Pending with</h3>
          {selected.pendingActions.length === 0
            ? <p>There are no outstanding actions on this request.</p>
            : (
              <ul className="pending-actions">
                {selected.pendingActions.map((action) => (
                  <li key={`${action.stakeholder}-${action.action}`}>
                    <strong>{action.stakeholder}</strong> — {action.action}
                  </li>
                ))}
              </ul>
            )}

          {selected.overallStatus === 'COMPLETED' && onViewConfirmation && (
            <button type="button" onClick={() => onViewConfirmation(selected.requestId)}>
              View completion confirmation
            </button>
          )}
          <button type="button" className="secondary" onClick={() => setSelected(null)}>Back to my requests</button>
        </div>
      )}
    </section>
  );
}
