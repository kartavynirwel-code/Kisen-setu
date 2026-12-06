import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Icon } from '../components/Icons.jsx';
import { Modal } from '../components/Modal.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { formatRupees } from '../format.js';
import { useToast } from '../toast.jsx';

const PAGE_SIZE = 20;
const FILTERS = [['', 'All'], ['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected']];

function StatusDialog({ claim, onClose, onSaved }) {
  const toast = useToast();
  const [status, setStatus] = useState(claim.status);
  const [reason, setReason] = useState(claim.rejectionReason || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event) {
    event.preventDefault();
    if (status === 'REJECTED' && !reason.trim()) {
      setError('Give a reason, so the farmer can see why the claim was rejected.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.updateClaimStatus(claim.id, status, status === 'REJECTED' ? reason.trim() : null);
      toast('Claim status updated.');
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Change claim status" onClose={onClose}>
      <form onSubmit={onSubmit}>
        <div className="modal-claim">
          <strong>{claim.farmerName}</strong><br />
          <span className="muted">{claim.kccAccountNo} - {claim.claimType} {claim.financialYear}</span>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="claim-status">Status</label>
          <select id="claim-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
        {status === 'REJECTED' && (
          <div className="field">
            <label className="field-label" htmlFor="reject-reason">Reason for rejection</label>
            <textarea id="reject-reason" className="input" maxLength={500} aria-describedby="reject-hint" value={reason}
                      onChange={(e) => setReason(e.target.value)} placeholder="For example: Land record not found" />
            <span id="reject-hint" className="hint">The farmer sees this in the WhatsApp / SMS reply.</span>
          </div>
        )}
        {error && <div className="alert alert-error" role="alert"><Icon name="alert" />{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <Spinner />}Save</button>
        </div>
      </form>
    </Modal>
  );
}

export function Claims() {
  const { isAdmin } = useAuth();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.claims({ status, page, size: PAGE_SIZE })
      .then((result) => { if (!cancelled) setData(result); })
      .catch((e) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [status, page, reloadKey]);

  const closeDialog = useCallback(() => setEditing(null), []);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;

  return (
    <>
      <div className="page-head">
        <h2>Claims</h2>
        <p>Every claim saved from an uploaded file, newest first.{isAdmin ? ' Update a claim when the portal decides it, and farmers can see the result by WhatsApp.' : ''}</p>
      </div>

      <section className="card">
        <div className="toolbar">
          <div className="segmented" role="group" aria-label="Filter by status">
            {FILTERS.map(([value, label]) => (
              <button key={label} type="button" aria-pressed={status === value}
                      onClick={() => { setStatus(value); setPage(0); }}>{label}</button>
            ))}
          </div>
          {data && <span className="muted">{data.total} {data.total === 1 ? 'claim' : 'claims'}</span>}
        </div>

        {error && <div className="alert alert-error" role="alert"><Icon name="alert" />{error}</div>}
        {loading && !data && <div className="loading"><Spinner />Loading claims...</div>}

        {data && data.items.length === 0 && !loading && (
          <div className="empty">
            <span className="drop-icon"><Icon name="file" size={26} /></span>
            <strong>No claims here yet</strong>
            <span>{status ? 'No claim has this status.' : 'Upload a claims file and the valid rows will show up here.'}</span>
          </div>
        )}

        {data && data.items.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th><th>KCC account</th><th>Farmer</th><th>Claim</th><th className="num">Loan</th>
                  <th className="num">Amount</th><th>Status</th>{isAdmin && <th><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">#{c.id}</td>
                    <td className="mono">{c.kccAccountNo}</td>
                    <td>{c.farmerName}</td>
                    <td className="mono">{c.claimType} {c.financialYear}</td>
                    <td className="num">{formatRupees(c.loanAmount)}</td>
                    <td className="num">{formatRupees(c.claimAmount)}</td>
                    <td>
                      <StatusBadge status={c.status} />
                      {c.rejectionReason && <div className="reason">{c.rejectionReason}</div>}
                    </td>
                    {isAdmin && (
                      <td><button type="button" className="btn btn-secondary btn-small" onClick={() => setEditing(c)}>Update</button></td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > 0 && (
          <div className="pager">
            <span>Page {data.page + 1} of {totalPages}</span>
            <button type="button" className="btn btn-secondary btn-small" disabled={data.page <= 0 || loading}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</button>
            <button type="button" className="btn btn-secondary btn-small" disabled={data.page + 1 >= totalPages || loading}
                    onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        )}
      </section>

      {editing && (
        <StatusDialog claim={editing} onClose={closeDialog}
                      onSaved={() => { setEditing(null); setReloadKey((k) => k + 1); }} />
      )}
    </>
  );
}
