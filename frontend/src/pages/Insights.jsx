import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { BarList, StackedBar } from '../components/BarList.jsx';
import { Icon } from '../components/Icons.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { errorLabel, formatDays, formatPercent, formatRupees } from '../format.js';

function Kpi({ label, value, hint }) {
  return (
    <div className="kpi">
      <dt>{label}</dt>
      <dd>{value}</dd>
      {hint && <span className="kpi-hint">{hint}</span>}
    </div>
  );
}

export function Insights() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api.analytics()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const totals = data?.totals;
  return (
    <>
      <div className="page-head">
        <h2>Insights</h2>
        <p>How claims are moving: how many are approved, how long decisions take, what is waiting, and which mistakes
          come up most. Figures are computed by the analytics service from saved claims; no farmer details are used.</p>
      </div>

      {loading && !data && <div className="card loading"><Spinner />Loading insights...</div>}
      {error && (
        <div className="card">
          <div className="alert alert-error" role="alert"><Icon name="alert" />{error}</div>
          <p><button type="button" className="btn btn-secondary btn-small retry" onClick={load}>Try again</button></p>
        </div>
      )}

      {totals && totals.claims === 0 && (
        <div className="card empty">
          <span className="drop-icon"><Icon name="chart" size={26} /></span>
          <strong>No claims to analyse yet</strong>
          <span>Upload a claims file and the figures will appear here.</span>
        </div>
      )}

      {totals && totals.claims > 0 && (
        <>
          <dl className="kpi-grid">
            <Kpi label="Claims" value={totals.claims} hint={`${formatRupees(totals.claimAmount)} claimed`} />
            <Kpi label="Approval rate" value={formatPercent(totals.approvalRate)} hint="of decided claims" />
            <Kpi label="Time to decision" value={formatDays(totals.avgDaysToDecision)} hint="on average" />
            <Kpi label="Pending" value={totals.pending} hint={`${formatRupees(data.amountByStatus.pending)} waiting`} />
          </dl>
          {data.totalClaims > data.analyzedClaims && (
            <p className="table-note">Based on the newest {data.analyzedClaims} of {data.totalClaims} claims.</p>
          )}

          <div className="two-col">
            <section className="card">
              <div className="card-head"><h3>Where claims stand</h3></div>
              <StackedBar label="Claims by status" parts={[
                { label: 'Approved', value: totals.approved, tone: 'green' },
                { label: 'Pending', value: totals.pending, tone: 'amber' },
                { label: 'Rejected', value: totals.rejected, tone: 'red' },
              ]} />
              <dl className="amounts">
                <div><dt>Approved</dt><dd>{formatRupees(data.amountByStatus.approved)}</dd></div>
                <div><dt>Pending</dt><dd>{formatRupees(data.amountByStatus.pending)}</dd></div>
                <div><dt>Rejected</dt><dd>{formatRupees(data.amountByStatus.rejected)}</dd></div>
              </dl>
            </section>
            <section className="card">
              <div className="card-head"><h3>Pending claims by age</h3></div>
              <BarList label="Pending claims by age" tone="amber"
                       items={data.pendingAgeing.map((b) => ({ label: b.bucket, value: b.count }))} />
              <p className="hint">Claims waiting a long time are the ones farmers start asking about.</p>
            </section>
          </div>

          <section className="card">
            <div className="card-head"><h3>By financial year</h3></div>
            <div className="table-wrap">
              <table className="table" aria-label="Claims by financial year">
                <thead><tr><th>Year</th><th className="num">Claims</th><th className="num">Approved</th>
                  <th className="num">Pending</th><th className="num">Rejected</th><th className="num">Claim amount</th></tr></thead>
                <tbody>
                  {data.byFinancialYear.map((y) => (
                    <tr key={y.financialYear}>
                      <td className="mono">{y.financialYear}</td><td className="num">{y.claims}</td>
                      <td className="num">{y.approved}</td><td className="num">{y.pending}</td>
                      <td className="num">{y.rejected}</td><td className="num">{formatRupees(y.claimAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="type-row">
              {data.byClaimType.map((t) => (
                <span key={t.claimType} className="chip neutral">{t.claimType}<b>{t.claims}</b> {formatRupees(t.claimAmount)}</span>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Most common mistakes in uploaded files</h3></div>
            {data.topErrors.length === 0 ? (
              <p className="muted">No validation errors recorded yet.</p>
            ) : (
              <BarList label="Most common mistakes" tone="red"
                       items={data.topErrors.map((e) => ({ key: e.code, label: errorLabel(e.code), value: e.count }))} />
            )}
          </section>
        </>
      )}
    </>
  );
}
