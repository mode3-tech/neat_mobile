import { Platform } from 'react-native';

export const APP_NAME = 'NEAT';


export const LOANS_ENABLED = Platform.OS !== 'ios';

export const NIGERIAN_PHONE_REGEX = /^\+234[789][01]\d{8}$/;
export const BVN_LENGTH = 11;
export const NIN_LENGTH = 11;
export const OTP_LENGTH = 6;
export const PIN_LENGTH = 4;
export const ACCOUNT_NUMBER_LENGTH = 10;
export const NEAT_BANK_CODE = '100040';
export const WEMA_BANK_CODE = '000017';
export const WEMA_BANK_NAME = 'Wema Bank / ALAT';
// ALAT rejects transfers of ₦50 or less.
export const WEMA_MIN_TRANSFER_AMOUNT = 50;

// Flat transfer fees in naira. Placeholder values mirrored from the review
// screens — replace with a backend-provided fee if the API starts returning one.
export const TRANSFER_FEE = 10.75;
export const BULK_FEE_PER_RECIPIENT = 10;

export const INSUFFICIENT_FUNDS_MESSAGE =
  'Insufficient funds for this transaction';

export const TOKEN_KEYS = {
  ACCESS: 'neat_access_token',
  REFRESH: 'neat_refresh_token',
} as const;

export const QUERY_KEYS = {
  APP_VERSION: 'app-version',
  SIGNUP_FLOW_VERSION: 'signup-flow-version',
  USER: 'user',
  LOAN: 'loan',
  LOANS: 'loans',
  LOAN_STATUS: 'loan-status',
  LOAN_HISTORY: 'loan-history',
  LOAN_DETAILS: 'loan-details',
  LOAN_HISTORY_BY_ID: 'loan-history-by-id',
  REPAYMENT: 'repayment',
  BANKS: 'banks',
  TRANSACTIONS: 'transactions',
  RECENT_TRANSACTIONS: 'recent-transactions',
  TRANSACTION_DETAILS: 'transaction-details',
  STATEMENT_JOB: 'statement-job',
  ACCOUNT_SUMMARY: 'account-summary',
  ACCOUNT_LIMITS: 'account-limits',
  KYC_STATUS: 'kyc-status',
  REGISTRATION_STATUS: 'registration-status',
  WEMA_FACE_STATUS: 'wema-face-status',
  TRANSFER_STATUS: 'transfer-status',
  VAS_CATEGORIES: 'vas-categories',
  VAS_BILLERS: 'vas-billers',
  VAS_PRODUCTS: 'vas-products',
} as const;

export const SESSION_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

export const SUPPORT_EMAIL = 'customerservice@neatmicrocredit.com.ng';
export const SUPPORT_PHONE = '+2347070192526';

export const PRIVACY_POLICY_URL = 'https://neatmicrocredit.com.ng/neatpay-privacy-policy.php';
export const TERMS_URL = 'https://neatmicrocredit.com.ng/neatpay-terms.php';

// Served from web/invite/ — routes by device, so shared links keep working
// when iOS ships without a new app release.
export const INVITE_URL = 'https://get.neatpays.com';
// export const INVITE_URL =
//   'https://play.google.com/store/apps/details?id=com.mode3.neatmobile';
