const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const formatRupees = (value) => (value === null || value === undefined ? '' : rupees.format(value));

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const LABELS = {
  REQUIRED_MISSING: 'Missing value',
  AADHAAR_FORMAT: 'Aadhaar format',
  AADHAAR_CHECKSUM: 'Aadhaar checksum',
  MOBILE_FORMAT: 'Mobile number',
  IFSC_FORMAT: 'IFSC code',
  BANK_ACCOUNT_FORMAT: 'Bank account',
  KCC_ACCOUNT_FORMAT: 'KCC account',
  LAND_RECORD_FORMAT: 'Land record ID',
  CLAIM_TYPE_INVALID: 'Claim type',
  FINANCIAL_YEAR_INVALID: 'Financial year',
  DOB_FORMAT: 'Date format',
  DOB_AGE_RANGE: 'Age out of range',
  DOB_MISMATCH_KYC: 'DOB differs from KYC',
  AREA_INVALID: 'Land area',
  LOAN_AMOUNT_INVALID: 'Loan amount',
  CLAIM_AMOUNT_INVALID: 'Claim amount',
  CLAIM_AMOUNT_EXCEEDS_LOAN: 'Claim above loan',
  NAME_MISMATCH_KYC: 'Name differs from KYC',
  LAND_OWNER_MISMATCH: 'Land owner mismatch',
  DUPLICATE_CLAIM: 'Duplicate claim',
  AADHAAR_CONFLICT: 'Aadhaar on two accounts',
  KCC_CONFLICT: 'KCC on two Aadhaar',
  DUPLICATE_CLAIM_STORED: 'Already saved',
  AADHAAR_CONFLICT_STORED: 'Aadhaar already registered',
  KCC_CONFLICT_STORED: 'KCC already registered',
  SHARED_MOBILE: 'Shared mobile number',
  SHARED_BANK_ACCOUNT: 'Shared bank account',
  SHARED_LAND_RECORD: 'Shared land record',
  CLAIM_RATIO_OUTLIER: 'Unusual claim amount',
  LOAN_PER_HECTARE_OUTLIER: 'Unusual loan per hectare',
};

export function errorLabel(code) {
  if (LABELS[code]) return LABELS[code];
  const text = String(code || '').toLowerCase().replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** [{code, label, count}] sorted by count, for the "what went wrong" summary. */
export function summariseErrors(errors) {
  const counts = new Map();
  errors.forEach((e) => counts.set(e.code, (counts.get(e.code) || 0) + 1));
  return [...counts.entries()]
    .map(([code, count]) => ({ code, label: errorLabel(code), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export const formatPercent = (ratio) => (ratio === null || ratio === undefined ? '-' : `${Math.round(ratio * 1000) / 10}%`);

export const formatDays = (days) => (days === null || days === undefined ? '-' : `${days} ${days === 1 ? 'day' : 'days'}`);
