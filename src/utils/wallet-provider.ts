import type { AccountSummary } from '@/types/account.types';

// The API has no provider field yet, so this keys off the display bank name.
// Swap it for a real field once the backend adds one; every Wema branch in the
// app goes through here.
export function isWemaWallet(summary: Pick<AccountSummary, 'bank_name'> | undefined): boolean {
  return !!summary && /wema|alat/i.test(summary.bank_name ?? '');
}
