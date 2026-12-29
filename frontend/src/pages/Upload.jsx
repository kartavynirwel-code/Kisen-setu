import { useState } from 'react';
export function Upload() {
  const [checked, setChecked] = useState(false);
  return <section><h1>Sample batch</h1>
    <p>Preview a simulated validation report for 39 fictional rows. Personal files cannot be uploaded.</p>
    <button className="btn btn-primary" onClick={()=>setChecked(!checked)}>{checked?'Reset':'Check sample batch'}</button>
    {checked && <div role="status"><h2>36 valid · 3 errors</h2>
      <table><thead><tr><th>Row</th><th>Issue</th><th>Correction</th></tr></thead>
      <tbody><tr><td>8, 21</td><td>Invalid IFSC</td><td>Check the branch code</td></tr>
      <tr><td>25</td><td>Missing farmer name</td><td>Enter the name from the record</td></tr></tbody></table>
      <a href="#/claims">Review the 36 valid claims</a></div>}
  </section>;
}
