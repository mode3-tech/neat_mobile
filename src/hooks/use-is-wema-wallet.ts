import { useAccountSummary } from '@/hooks/use-account-summary';
import { isWemaWallet } from '@/utils/wallet-provider';

export function useIsWemaWallet(): boolean {
  const { data } = useAccountSummary();
  return isWemaWallet(data);
}
