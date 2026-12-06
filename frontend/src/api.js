// All calls to the KisanSetu backend. The token lives in sessionStorage (cleared when the tab closes).

const KEYS = { token: 'kisansetu.token', user: 'kisansetu.user', role: 'kisansetu.role' };

export const session = {
  get token() { return sessionStorage.getItem(KEYS.token); },
  get user() { return sessionStorage.getItem(KEYS.user); },
  get role() { return sessionStorage.getItem(KEYS.role); },
  save({ token, username, role }) {
    sessionStorage.setItem(KEYS.token, token);
    sessionStorage.setItem(KEYS.user, username);
    sessionStorage.setItem(KEYS.role, role);
  },
  clear() { Object.values(KEYS).forEach((k) => sessionStorage.removeItem(k)); },
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let unauthorizedHandler = null;
export function onUnauthorized(handler) { unauthorizedHandler = handler; }

async function send(path, { method = 'GET', json, body, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  if (session.token) requestHeaders.Authorization = `Bearer ${session.token}`;
  let payload = body;
  if (json !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(json);
  }

  let response;
  try {
    response = await fetch(path, { method, headers: requestHeaders, body: payload });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 401 && !path.startsWith('/api/auth/login')) {
    if (unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(401, 'Your session has ended. Please log in again.');
  }
  if (!response.ok) {
    let message = response.status === 403 ? 'You do not have permission to do that.' : `Request failed (${response.status})`;
    try {
      const problem = await response.json();
      if (problem && problem.detail) message = problem.detail;
    } catch { /* the error body was not JSON */ }
    throw new ApiError(response.status, message);
  }
  return response;
}

const json = (response) => response.json();

export const api = {
  login: (username, password) => send('/api/auth/login', { method: 'POST', json: { username, password } }).then(json),
  uploadBatch: (file, dryRun) => {
    const form = new FormData();
    form.append('file', file);
    return send(`/api/batches?dryRun=${dryRun ? 'true' : 'false'}`, { method: 'POST', body: form }).then(json);
  },
  batchErrors: (id) => send(`/api/batches/${id}/errors`).then(json),
  errorReport: (id) => send(`/api/batches/${id}/error-report`).then((r) => r.blob()),
  claims: ({ status = '', page = 0, size = 20 } = {}) =>
    send(`/api/claims?page=${page}&size=${size}${status ? `&status=${encodeURIComponent(status)}` : ''}`).then(json),
  updateClaimStatus: (id, status, rejectionReason) =>
    send(`/api/claims/${id}/status`, { method: 'PATCH', json: { status, rejectionReason } }).then(json),
  analytics: () => send('/api/analytics').then(json),
  users: () => send('/api/users').then(json),
  createUser: (user) => send('/api/users', { method: 'POST', json: user }).then(json),
};
