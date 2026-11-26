import { useQuery } from '@tanstack/react-query';

import { QUERY_KEYS } from '@/constants';
import { transactionService } from '@/services/transaction.service';

export type TransferOutcome = 'processing' | 'successful' | 'failed';

const BACKOFF_MS = [3000, 5000, 10_000];
const STEADY_MS = 15_000;

function toOutcome(status: string | undefined): TransferOutcome {
  const s = (status ?? '').toLowerCase();
  if (s === 'successful' || s === 'success' || s === 'completed') return 'successful';
  if (s === 'failed' || s === 'reversed' || s === 'declined') return 'failed';
  return 'processing';
}

/**
 * ALAT accepts a transfer first and moves the money later, so a 2xx from
 * /wallet/transfer only means "processing". This polls the transaction with
 * backoff until it settles. It never re-sends: each send is a new debit.
 */
export function useTransferStatus(reference: string | undefined, enabled: boolean) {
  const query = useQuery({
    queryKey: [QUERY_KEYS.TRANSFER_STATUS, reference],
    queryFn: () => transactionService.getById(reference!),
    enabled: enabled && !!reference,
    retry: false,
    refetchInterval: (q) => {
      if (toOutcome(q.state.data?.status) !== 'processing') return false;
      const attempt = q.state.dataUpdateCount + q.state.errorUpdateCount;
      return BACKOFF_MS[attempt] ?? STEADY_MS;
    },
  });

  return toOutcome(query.data?.status);
}
