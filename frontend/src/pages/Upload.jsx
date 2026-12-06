import { useRef, useState } from 'react';
import { api } from '../api.js';
import { DonutChart } from '../components/DonutChart.jsx';
import { Icon } from '../components/Icons.jsx';
import { Spinner } from '../components/Spinner.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { errorLabel, formatBytes, summariseErrors } from '../format.js';
import { useToast } from '../toast.jsx';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SHOWN = 200;

function checkFile(file) {
  if (!/\.(xlsx|csv)$/i.test(file.name)) return 'Please choose an .xlsx or .csv file.';
  if (file.size > MAX_BYTES) return 'The file is larger than 5 MB.';
  if (file.size === 0) return 'The file is empty.';
  return '';
}

export function Upload() {
  const toast = useToast();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dryRun, setDryRun] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  function choose(candidate) {
    if (!candidate) return;
    const problem = checkFile(candidate);
    setError(problem);
    setFile(problem ? null : candidate);
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!file) { setError('Choose a file first.'); return; }
    setError('');
    setBusy(true);
    try {
      const batch = await api.uploadBatch(file, dryRun);
      const hasItems = batch.errorRows > 0 || (batch.warnings || 0) > 0;
      const items = hasItems ? await api.batchErrors(batch.id) : [];
      setResult({ batch, items });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function downloadReport() {
    try {
      const blob = await api.errorReport(result.batch.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `batch-${result.batch.id}-errors.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  const batch = result?.batch;
  const items = result?.items || [];
  const errors = items.filter((i) => (i.severity || 'ERROR') === 'ERROR');
  const warnings = items.filter((i) => i.severity === 'WARNING');
  const summary = summariseErrors(errors);

  return (
    <>
      <div className="page-head">
        <h2>Upload claims</h2>
        <p>Upload the claims sheet. Rows without errors are saved as claims; rows with problems are listed below so you can
          fix them in the sheet and upload them again.</p>
      </div>

      <form className="card" onSubmit={onSubmit}>
        <label className={`dropzone${dragging ? ' dragging' : ''}`}
               onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
               onDragLeave={() => setDragging(false)}
               onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files[0]); }}>
          <input ref={inputRef} className="sr-only" type="file" accept=".xlsx,.csv" aria-label="Claims file"
                 onChange={(e) => choose(e.target.files[0])} />
          <span className="drop-icon"><Icon name="upload" size={24} /></span>
          <strong>Drop your file here, or click to browse</strong>
          <span className="muted">.xlsx (first sheet) or .csv, up to 5 MB and 5000 rows</span>
          {file && <span className="file-pill"><Icon name="file" size={18} />{file.name} <span className="muted">{formatBytes(file.size)}</span></span>}
        </label>

        {error && <div className="alert alert-error" role="alert"><Icon name="alert" />{error}</div>}

        <div className="upload-actions">
          <label className="switch">
            <input type="checkbox" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} />
            <span className="switch-track" />
            <span>Check only, do not save</span>
          </label>
          <div className="sample-link">
            No file handy? <a href="/sample_claims.csv" download>Download a sample</a> with 100 rows and 15 deliberate mistakes.
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy || !file}>
            {busy ? <Spinner /> : <Icon name="upload" size={18} />}{busy ? 'Checking...' : dryRun ? 'Check file' : 'Upload and save'}
          </button>
        </div>
      </form>

      {batch && (
        <section className="card" aria-label="Upload result">
          <div className="card-head">
            <h3>Result for {batch.fileName}</h3>
            <StatusBadge status={batch.status} />
          </div>
          <div className="result-grid">
            <DonutChart valid={batch.validRows} total={batch.totalRows} />
            <dl className="stat-grid">
              <div className="stat"><dt>Rows</dt><dd>{batch.totalRows}</dd></div>
              <div className="stat good"><dt>Valid</dt><dd>{batch.validRows}</dd></div>
              <div className="stat bad"><dt>With errors</dt><dd>{batch.errorRows}</dd></div>
              <div className="stat warn"><dt>Warnings</dt><dd>{batch.warnings || 0}</dd></div>
              <div className="stat"><dt>Batch</dt><dd>#{batch.id}</dd></div>
            </dl>
          </div>

          {batch.status === 'COMMITTED' && batch.validRows > 0 && (
            <div className="success-banner"><Icon name="check" />{batch.validRows} claims saved.</div>
          )}
          {batch.status === 'VALIDATED' && (
            <div className="alert alert-info" role="status"><Icon name="alert" />Checked only: nothing was saved.</div>
          )}
          {batch.errorRows === 0 && <div className="success-banner"><Icon name="check" />No errors found in this file.</div>}
          {batch.screening === 'UNAVAILABLE' && (
            <div className="alert alert-info" role="status"><Icon name="alert" />Pattern screening was not available for this upload. The file was still checked and saved as above.</div>
          )}

          {errors.length > 0 && (
            <>
              <div className="chip-row" aria-label="Problems by type">
                {summary.map((s) => <span key={s.code} className="chip">{s.label}<b>{s.count}</b></span>)}
              </div>
              <div className="card-head">
                <h3>What to fix</h3>
                <button type="button" className="btn btn-secondary btn-small" onClick={downloadReport}>
                  <Icon name="download" size={16} />Download error report
                </button>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Row</th><th>Problem</th><th>Field</th><th>Details</th><th>Suggested fix</th></tr></thead>
                  <tbody>
                    {errors.slice(0, MAX_SHOWN).map((e, i) => (
                      <tr key={`${e.row}-${e.code}-${i}`}>
                        <td className="mono">{e.row}</td>
                        <td><span className="code-tag">{errorLabel(e.code)}</span></td>
                        <td className="mono">{e.field}</td>
                        <td className="wrap">{e.message}</td>
                        <td className="wrap">{e.suggestion || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {errors.length > MAX_SHOWN && (
                <p className="table-note">Showing the first {MAX_SHOWN} of {errors.length} problems. Download the report for the full list.</p>
              )}
            </>
          )}

          {warnings.length > 0 && (
            <>
              <div className="card-head">
                <h3>Worth a second look</h3>
                {errors.length === 0 && (
                  <button type="button" className="btn btn-secondary btn-small" onClick={downloadReport}>
                    <Icon name="download" size={16} />Download report
                  </button>
                )}
              </div>
              <p className="muted">These rows are not wrong, and they are saved. They match patterns a person should confirm,
                such as one phone number or bank account on several farmers.</p>
              <div className="table-wrap">
                <table className="table" aria-label="Warnings">
                  <thead><tr><th>Row</th><th>Pattern</th><th>Details</th><th>What to check</th></tr></thead>
                  <tbody>
                    {warnings.slice(0, MAX_SHOWN).map((w, i) => (
                      <tr key={`${w.row}-${w.code}-${i}`}>
                        <td className="mono">{w.row}</td>
                        <td><span className="code-tag amber">{errorLabel(w.code)}</span></td>
                        <td className="wrap">{w.message}</td>
                        <td className="wrap">{w.suggestion || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
