import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

/** A fake backend: route table keyed by "METHOD /path" (query string ignored). */
function mockBackend(routes) {
  const calls = [];
  globalThis.fetch = vi.fn(async (path, options = {}) => {
    const method = options.method || 'GET';
    calls.push({ path, method, options });
    const handler = routes[`${method} ${path.split('?')[0]}`];
    if (!handler) return { ok: false, status: 404, json: async () => ({ detail: `no route ${method} ${path}` }) };
    const r = typeof handler === 'function' ? handler(path, options) : handler;
    return { ok: r.status < 400, status: r.status, json: async () => r.body, blob: async () => r.blob };
  });
  return calls;
}

const login = (role = 'BANK_ADMIN', username = 'admin') => ({
  status: 200, body: { token: 'T0K', tokenType: 'Bearer', expiresInSeconds: 3600, username, role },
});

async function logIn(user = 'admin', pass = 'right-password-1') {
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: user } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: pass } });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

const claimsPage = {
  items: [
    { id: 11, batchId: 1, kccAccountNo: 'MP2025000101', farmerName: '<b>Ramesh</b> Patel', claimType: 'IS', financialYear: '2025-2026', loanAmount: 100000, claimAmount: 4000, status: 'PENDING', rejectionReason: null },
    { id: 12, batchId: 1, kccAccountNo: 'MP2025000102', farmerName: 'Sunita Devi', claimType: 'PRI', financialYear: '2025-2026', loanAmount: 80000, claimAmount: 2400, status: 'REJECTED', rejectionReason: 'Land record not found' },
  ],
  page: 0, size: 20, total: 45,
};

beforeEach(() => { cleanup(); });

describe('login', () => {
  it('shows the brand, the form and no public sign-up', () => {
    mockBackend({});
    render(<App />);
    expect(screen.getAllByLabelText('KisanSetu logo').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeTruthy();
    expect(screen.queryByText(/sign up|create account|register/i)).toBeNull();
    expect(screen.getByText(/accounts are created by your bank admin/i)).toBeTruthy();
  });

  it('shows the server message for a wrong password and stays on the form', async () => {
    mockBackend({ 'POST /api/auth/login': { status: 401, body: { detail: 'Invalid username or password' } } });
    render(<App />);
    await logIn('admin', 'wrong');
    expect((await screen.findByRole('alert')).textContent).toContain('Invalid username or password');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy();
  });

  it('toggles password visibility', () => {
    mockBackend({});
    render(<App />);
    const input = screen.getByLabelText("Password");
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.type).toBe('text');
  });

  it('logs in an admin, keeps the token in sessionStorage only, and shows the Users page link', async () => {
    mockBackend({ 'POST /api/auth/login': login() });
    render(<App />);
    await logIn();
    expect(await screen.findByRole('heading', { name: 'Upload claims' })).toBeTruthy();
    expect(sessionStorage.getItem('kisansetu.token')).toBe('T0K');
    expect(localStorage.length).toBe(0);
    expect(screen.getByText('Bank admin')).toBeTruthy();
    expect(screen.getByRole('link', { name: /users/i })).toBeTruthy();
  });

  it('hides the Users page from operators, even by URL', async () => {
    mockBackend({ 'POST /api/auth/login': login('CSC_OPERATOR', 'operator1') });
    render(<App />);
    await logIn('operator1');
    await screen.findByRole('heading', { name: 'Upload claims' });
    expect(screen.queryByRole('link', { name: /users/i })).toBeNull();
    window.location.hash = '#/users';
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Upload claims' })).toBeTruthy());
    expect(screen.queryByRole('heading', { name: 'Users' })).toBeNull();
  });

  it('logs out', async () => {
    mockBackend({ 'POST /api/auth/login': login() });
    render(<App />);
    await logIn();
    fireEvent.click(await screen.findByRole('button', { name: /log out/i }));
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeTruthy();
    expect(sessionStorage.getItem('kisansetu.token')).toBeNull();
  });
});

describe('upload', () => {
  const errors = [
    { row: 8, field: 'aadhaar', code: 'AADHAAR_CHECKSUM', message: 'Aadhaar fails the checksum test (XXXXXXXX0128)', suggestion: 'Look for a mistyped digit' },
    { row: 9, field: 'kyc_name', code: 'NAME_MISMATCH_KYC', message: "Name '<img src=x onerror=alert(1)>' does not match", suggestion: null },
  ];
  const backend = (extra = {}) => mockBackend({
    'POST /api/auth/login': login(),
    'POST /api/batches': { status: 201, body: { id: 5, fileName: 'x.csv', status: 'COMMITTED', totalRows: 100, validRows: 85, errorRows: 15 } },
    'GET /api/batches/5/errors': { status: 200, body: errors },
    'GET /api/batches/5/error-report': { status: 200, body: null, blob: new Blob(['x']) },
    ...extra,
  });
  const chooseFile = (name = 'x.csv', size = 20) => {
    const file = new File(['a'.repeat(size)], name, { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Claims file'), { target: { files: [file] } });
    return file;
  };

  it('uploads with auth, shows the result, the problem summary and the error table', async () => {
    const calls = backend();
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    chooseFile();
    fireEvent.click(screen.getByRole('button', { name: /upload and save/i }));

    const result = await screen.findByLabelText('Upload result');
    const upload = calls.find((c) => c.path.startsWith('/api/batches?'));
    expect(upload.path).toBe('/api/batches?dryRun=false');
    expect(upload.options.headers.Authorization).toBe('Bearer T0K');
    expect(upload.options.body.get('file').name).toBe('x.csv');
    expect(within(result).getByText('85')).toBeTruthy();
    expect(within(result).getByText(/85 claims saved/)).toBeTruthy();
    expect(within(result).getByText('85%')).toBeTruthy();
    expect(within(result).getAllByText('Aadhaar checksum').length).toBeGreaterThan(0);
    expect(within(result).getAllByRole('row').length).toBe(3); // header + 2 errors
  });

  it('treats server text as text, never as HTML', async () => {
    backend();
    const { container } = render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    chooseFile();
    fireEvent.click(screen.getByRole('button', { name: /upload and save/i }));
    await screen.findByLabelText('Upload result');
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/<img src=x onerror=alert\(1\)>/)).toBeTruthy();
  });

  it('check-only sends dryRun=true and says nothing was saved', async () => {
    const calls = backend({ 'POST /api/batches': { status: 201, body: { id: 5, fileName: 'x.csv', status: 'VALIDATED', totalRows: 100, validRows: 85, errorRows: 15 } } });
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    chooseFile();
    fireEvent.click(screen.getByLabelText(/check only/i));
    fireEvent.click(screen.getByRole('button', { name: /check file/i }));
    await screen.findByText(/nothing was saved/i);
    expect(calls.find((c) => c.path.startsWith('/api/batches?')).path).toBe('/api/batches?dryRun=true');
  });

  it('rejects the wrong file type before calling the server', async () => {
    const calls = backend();
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    chooseFile('claims.pdf');
    expect((await screen.findByRole('alert')).textContent).toMatch(/\.xlsx or \.csv/);
    expect(screen.getByRole('button', { name: /upload and save/i }).disabled).toBe(true);
    expect(calls.some((c) => c.path.startsWith('/api/batches'))).toBe(false);
  });

  it('downloads the error report with the bearer token', async () => {
    const calls = backend();
    URL.createObjectURL = vi.fn(() => 'blob:fake');
    URL.revokeObjectURL = vi.fn();
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    chooseFile();
    fireEvent.click(screen.getByRole('button', { name: /upload and save/i }));
    await screen.findByLabelText('Upload result');
    fireEvent.click(screen.getByRole('button', { name: /download error report/i }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
    const report = calls.find((c) => c.path === '/api/batches/5/error-report');
    expect(report.options.headers.Authorization).toBe('Bearer T0K');
  });

  it('shows a clean "no errors" result', async () => {
    backend({ 'POST /api/batches': { status: 201, body: { id: 6, fileName: 'ok.csv', status: 'COMMITTED', totalRows: 10, validRows: 10, errorRows: 0 } } });
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    chooseFile('ok.csv');
    fireEvent.click(screen.getByRole('button', { name: /upload and save/i }));
    expect(await screen.findByText(/no errors found/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /download error report/i })).toBeNull();
  });
});

describe('claims', () => {
  const open = async (role = 'BANK_ADMIN', extra = {}) => {
    const calls = mockBackend({
      'POST /api/auth/login': login(role, role === 'BANK_ADMIN' ? 'admin' : 'operator1'),
      'GET /api/claims': { status: 200, body: claimsPage },
      'PATCH /api/claims/11/status': { status: 200, body: {} },
      ...extra,
    });
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    window.location.hash = '#/claims';
    await screen.findByRole('heading', { name: 'Claims' });
    return calls;
  };

  it('lists claims with rupee formatting, badges, the reason and paging', async () => {
    await open();
    expect(await screen.findByText('MP2025000101')).toBeTruthy();
    expect(screen.getByText('₹1,00,000')).toBeTruthy();
    expect(screen.getByText('Land record not found')).toBeTruthy();
    expect(screen.getByText('Page 1 of 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(false);
  });

  it('escapes HTML in farmer names', async () => {
    await open();
    await screen.findByText('MP2025000101');
    expect(screen.getByText('<b>Ramesh</b> Patel')).toBeTruthy();
    expect(document.querySelector('td b')).toBeNull();
  });

  it('sends the status filter to the API', async () => {
    const calls = await open();
    await screen.findByText('MP2025000101');
    fireEvent.click(screen.getByRole('button', { name: 'Rejected' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/api/claims?page=0&size=20&status=REJECTED')).toBe(true));
  });

  it('lets an admin reject only with a reason, then sends the change', async () => {
    const calls = await open();
    await screen.findByText('MP2025000101');
    fireEvent.click(screen.getAllByRole('button', { name: 'Update' })[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Status'), { target: { value: 'REJECTED' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/give a reason/i);
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);

    fireEvent.change(within(dialog).getByLabelText('Reason for rejection'), { target: { value: 'IFSC wrong' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH');
    expect(patch.path).toBe('/api/claims/11/status');
    expect(JSON.parse(patch.options.body)).toEqual({ status: 'REJECTED', rejectionReason: 'IFSC wrong' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('gives operators no way to change status', async () => {
    await open('CSC_OPERATOR');
    await screen.findByText('MP2025000101');
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();
  });

  it('shows an empty state', async () => {
    await open('BANK_ADMIN', { 'GET /api/claims': { status: 200, body: { items: [], page: 0, size: 20, total: 0 } } });
    expect(await screen.findByText(/no claims here yet/i)).toBeTruthy();
  });

  it('logs the user out when the server says the session ended', async () => {
    await open();
    await screen.findByText('MP2025000101');
    globalThis.fetch = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeTruthy();
    expect(screen.getByText(/your session has ended/i)).toBeTruthy();
    expect(sessionStorage.getItem('kisansetu.token')).toBeNull();
  });
});

describe('users (admin)', () => {
  const open = async (extra = {}) => {
    const calls = mockBackend({
      'POST /api/auth/login': login(),
      'GET /api/users': { status: 200, body: [{ id: 1, username: 'admin', role: 'BANK_ADMIN' }] },
      'POST /api/users': (path, options) => ({ status: 201, body: { id: 2, username: JSON.parse(options.body).username.toLowerCase(), role: 'CSC_OPERATOR' } }),
      ...extra,
    });
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    window.location.hash = '#/users';
    await screen.findByRole('heading', { name: 'Users' });
    return calls;
  };
  const fill = (u, p) => {
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: u } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: p } });
  };

  it('lists users and creates an operator', async () => {
    const calls = await open();
    expect(await screen.findByText('Bank admin', { selector: 'td' })).toBeTruthy();
    fill('Operator1', 'operator-password-1');
    fireEvent.click(screen.getByRole('button', { name: /create user/i }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/api/users')).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === 'POST' && c.path === '/api/users').options.body))
      .toEqual({ username: 'Operator1', password: 'operator-password-1', role: 'CSC_OPERATOR' });
    expect(await screen.findByText(/user "operator1" created/i)).toBeTruthy();
    expect(screen.getByLabelText('Username').value).toBe('');
  });

  it('validates a short password and a bad username before calling the server', async () => {
    const calls = await open();
    fill('ab', 'operator-password-1');
    fireEvent.click(screen.getByRole('button', { name: /create user/i }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/username must be/i);
    fill('operator1', 'short');
    fireEvent.click(screen.getByRole('button', { name: /create user/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/at least 12/i));
    expect(calls.some((c) => c.method === 'POST' && c.path === '/api/users')).toBe(false);
  });

  it('shows the server error for a taken username', async () => {
    await open({ 'POST /api/users': { status: 409, body: { detail: 'That username is already taken' } } });
    fill('admin', 'operator-password-1');
    fireEvent.click(screen.getByRole('button', { name: /create user/i }));
    expect((await screen.findByRole('alert')).textContent).toContain('already taken');
  });
});

describe('warnings on the upload result', () => {
  const warnings = [
    { row: 11, severity: 'WARNING', field: 'mobile', code: 'SHARED_MOBILE', message: 'This mobile number appears for 3 different farmers in this file', suggestion: 'Check for typing errors' },
    { row: 91, severity: 'WARNING', field: 'claim_amount', code: 'CLAIM_RATIO_OUTLIER', message: 'Claim is 120.0% of the loan', suggestion: 'Check the amounts' },
  ];
  const error = { row: 8, severity: 'ERROR', field: 'aadhaar', code: 'AADHAAR_CHECKSUM', message: 'Aadhaar fails the checksum test (XXXXXXXX0128)', suggestion: null };
  const open = async (batch, items) => {
    const calls = mockBackend({
      'POST /api/auth/login': login(),
      'POST /api/batches': { status: 201, body: { id: 9, fileName: 'x.csv', status: 'COMMITTED', totalRows: 100, validRows: 85, errorRows: 15, warnings: 2, screening: 'OK', ...batch } },
      'GET /api/batches/9/errors': { status: 200, body: items },
    });
    render(<App />);
    await logIn();
    await screen.findByRole('heading', { name: 'Upload claims' });
    fireEvent.change(screen.getByLabelText('Claims file'), { target: { files: [new File(['a'], 'x.csv')] } });
    fireEvent.click(screen.getByRole('button', { name: /upload and save/i }));
    await screen.findByLabelText('Upload result');
    return calls;
  };

  it('shows warnings in their own section, separate from errors, and counts them', async () => {
    await open({}, [error, ...warnings]);
    const result = screen.getByLabelText('Upload result');
    expect(within(result).getByText('Worth a second look')).toBeTruthy();
    expect(within(result).getByText('Shared mobile number')).toBeTruthy();
    expect(within(result).getByText('Unusual claim amount')).toBeTruthy();
    expect(within(screen.getByRole('table', { name: 'Warnings' })).getAllByRole('row').length).toBe(3); // header + 2
    expect(within(result).getByText('Warnings').nextSibling.textContent).toBe('2');
    // the error table only holds the error
    const errorTable = within(result).getAllByRole('table').find((t) => t.getAttribute('aria-label') !== 'Warnings');
    expect(within(errorTable).getAllByRole('row').length).toBe(2);
  });

  it('a file with only warnings is a clean file with things to check, and the report is still downloadable', async () => {
    await open({ errorRows: 0, validRows: 100 }, warnings);
    expect(await screen.findByText(/no errors found/i)).toBeTruthy();
    expect(screen.getByText('Worth a second look')).toBeTruthy();
    expect(screen.getByRole('button', { name: /download report/i })).toBeTruthy();
  });

  it('says so when pattern screening was unavailable, without blocking the result', async () => {
    await open({ screening: 'UNAVAILABLE', warnings: 0 }, [error]);
    expect(screen.getByText(/pattern screening was not available/i)).toBeTruthy();
    expect(screen.getByText(/85 claims saved/)).toBeTruthy();
    expect(screen.queryByText('Worth a second look')).toBeNull();
  });

  it('stays quiet when screening is simply not configured', async () => {
    await open({ screening: 'DISABLED', warnings: 0 }, [error]);
    expect(screen.queryByText(/pattern screening was not available/i)).toBeNull();
  });
});

describe('insights dashboard', () => {
  const analytics = {
    analyzedClaims: 5, totalClaims: 5,
    totals: { claims: 5, loanAmount: 450000, claimAmount: 14500, approved: 2, pending: 2, rejected: 1, approvalRate: 0.6667, avgDaysToDecision: 3.7 },
    amountByStatus: { approved: 6700, pending: 5400, rejected: 2400 },
    byFinancialYear: [
      { financialYear: '2025-2026', claims: 3, approved: 1, pending: 1, rejected: 1, claimAmount: 10000 },
      { financialYear: '2024-2025', claims: 2, approved: 1, pending: 1, rejected: 0, claimAmount: 4500 },
    ],
    byClaimType: [{ claimType: 'IS', claims: 3, claimAmount: 8200 }, { claimType: 'PRI', claims: 2, claimAmount: 6300 }],
    pendingAgeing: [{ bucket: '0-7 days', count: 1 }, { bucket: '8-30 days', count: 0 }, { bucket: '31-90 days', count: 1 }, { bucket: 'Over 90 days', count: 0 }],
    topErrors: [{ code: 'AADHAAR_CHECKSUM', count: 9 }, { code: 'MOBILE_FORMAT', count: 4 }],
  };
  const open = async (role, route) => {
    const calls = mockBackend({ 'POST /api/auth/login': login(role, 'someone'), ...route });
    render(<App />);
    await logIn('someone');
    await screen.findByRole('heading', { name: 'Upload claims' });
    window.location.hash = '#/insights';
    await screen.findByRole('heading', { name: 'Insights' });
    return calls;
  };

  it('shows the headline numbers, the status split, ageing, years and common mistakes', async () => {
    const calls = await open('BANK_ADMIN', { 'GET /api/analytics': { status: 200, body: analytics } });
    expect(await screen.findByText('66.7%')).toBeTruthy();
    expect(screen.getByText('3.7 days')).toBeTruthy();
    expect(screen.getByText('₹14,500 claimed')).toBeTruthy();
    expect(within(screen.getByLabelText('Claims by status')).getByText('Approved').parentElement.textContent).toContain('2');
    expect(within(screen.getByLabelText('Pending claims by age')).getByText('31-90 days')).toBeTruthy();
    const year = within(screen.getByRole('table', { name: 'Claims by financial year' }));
    expect(year.getByText('2025-2026')).toBeTruthy();
    expect(year.getByText('₹10,000')).toBeTruthy();
    expect(within(screen.getByLabelText('Most common mistakes')).getByText('Aadhaar checksum')).toBeTruthy();
    expect(calls.find((c) => c.path === '/api/analytics').options.headers.Authorization).toBe('Bearer T0K');
  });

  it('is open to operators as well as admins', async () => {
    await open('CSC_OPERATOR', { 'GET /api/analytics': { status: 200, body: analytics } });
    expect(await screen.findByText('66.7%')).toBeTruthy();
    expect(screen.getByRole('link', { name: /insights/i })).toBeTruthy();
  });

  it('says when it is based on only part of the claims', async () => {
    await open('BANK_ADMIN', { 'GET /api/analytics': { status: 200, body: { ...analytics, analyzedClaims: 20000, totalClaims: 31000 } } });
    expect(await screen.findByText(/newest 20000 of 31000 claims/)).toBeTruthy();
  });

  it('shows a friendly message when the analytics service is down and retries on request', async () => {
    let up = false;
    const calls = await open('BANK_ADMIN', {
      'GET /api/analytics': () => (up ? { status: 200, body: analytics } : { status: 503, body: { detail: 'The analytics service is not available right now. Try again in a moment.' } }),
    });
    expect((await screen.findByRole('alert')).textContent).toMatch(/not available right now/);
    up = true;
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('66.7%')).toBeTruthy();
    expect(calls.filter((c) => c.path === '/api/analytics').length).toBe(2);
  });

  it('has an empty state, and no dashes for missing averages', async () => {
    await open('BANK_ADMIN', { 'GET /api/analytics': { status: 200, body: { ...analytics, analyzedClaims: 0, totalClaims: 0, totals: { ...analytics.totals, claims: 0 } } } });
    expect(await screen.findByText(/no claims to analyse yet/i)).toBeTruthy();
  });

  it('shows a dash when nothing has been decided yet', async () => {
    await open('BANK_ADMIN', { 'GET /api/analytics': { status: 200, body: { ...analytics, totals: { ...analytics.totals, approvalRate: null, avgDaysToDecision: null } } } });
    const kpis = await screen.findByText('Approval rate');
    expect(kpis.nextSibling.textContent).toBe('-');
  });
});
