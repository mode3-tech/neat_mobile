import { useQuery } from '@tanstack/react-query';

import { QUERY_KEYS } from '@/constants';
import { tierService } from '@/services/tier.service';

export function useKycStatus(enabled = true) {
  return useQuery({
    queryKey: [QUERY_KEYS.KYC_STATUS],
    queryFn: tierService.getKycStatus,
    enabled,
  });
}
