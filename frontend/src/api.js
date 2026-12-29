// Offline demonstration. The token lives in sessionStorage (cleared when the tab closes).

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


const rows = Array.from({length: 36}, (_, i) => ({
  id: i+1, farmerName: ['Meera','Arun','Kavita','Ravi','Nisha','Dev'][i%6]+' '+['Patel','Rao','Verma','Singh','Joshi','Shah'][Math.floor(i/6)],
  kccAccountNo: 'DEMO-'+(1001+i), claimType: i%2 ? 'PRI':'IS',
  financialYear: i<24?'2025-26':'2024-25', loanAmount: 50000+i*2500,
  claimAmount: (50000+i*2500)*(i%2?0.03:0.02),
  status: ['PENDING','APPROVED','APPROVED','REJECTED','PENDING'][i%5],
  rejectionReason: i%5===3?'Land record mismatch':null
}));
function summary(group) {
  const count = status => group.filter(c => c.status===status).length;
  return {claims:group.length, approved:count('APPROVED'), rejected:count('REJECTED'),
    pending:count('PENDING'), claimAmount:group.reduce((sum,c)=>sum+c.claimAmount,0)};
}
export const api = {
  async login() { return {username:'Demo',token:'offline',role:'BANK_ADMIN'}; },
  async claims({status='',page=0,size=20}={}) {
    const list=rows.filter(c=>!status || c.status===status);
    return {items:list.slice(page*size,(page+1)*size),page,size,total:list.length};
  },
  async updateClaimStatus(id,status,rejectionReason) {
    Object.assign(rows.find(c=>c.id===id),{status,rejectionReason});
  },
  async analytics() {
    const totals=summary(rows);
    totals.approvalRate=totals.approved/(totals.approved+totals.rejected)||0;
    const groupBy = field => [...new Set(rows.map(c=>c[field]))].map(key=>({
      [field]:key,...summary(rows.filter(c=>c[field]===key))
    }));
    return { totals,totalClaims:rows.length,analyzedClaims:rows.length,
      amountByStatus:Object.fromEntries(['pending','approved','rejected'].map(key=>
        [key,summary(rows.filter(c=>c.status===key.toUpperCase())).claimAmount])),
      byFinancialYear:groupBy('financialYear'),byClaimType:groupBy('claimType'),
      pendingAgeing:[{bucket:'0–7 days',count:totals.pending}],
      topErrors:[{code:'IFSC_FORMAT',count:2},{code:'REQUIRED_MISSING',count:1}] };
  }
};
