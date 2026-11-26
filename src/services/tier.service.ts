import type { ApiEnvelope } from '@/types/api.types';
import type { KycStatus, ResidentialAddress } from '@/types/tier.types';
import { api, throwApiError } from './api';

export const tierService = {
  getKycStatus: async (): Promise<KycStatus> => {
    try {
      const response = await api.get<ApiEnvelope<KycStatus>>('/tier/kyc-status');
      return response.data.data ?? {};
    } catch (error) {
      throwApiError(error, 'Could not load your account level');
    }
  },

  // For Wema this also submits the Tier 2 upgrade, and it can fail on the bank
  // side after the face itself matched. Re-read kyc-status either way.
  validateNinFace: async (image: string): Promise<void> => {
    try {
      await api.post<ApiEnvelope>('/tier/validate/nin/face', { image });
    } catch (error) {
      throwApiError(error, 'Face verification failed');
    }
  },

  // Success means ALAT accepted the request for review, not that it's approved.
  upgradeTier3: async (residentialAddress: ResidentialAddress): Promise<void> => {
    try {
      await api.post<ApiEnvelope>('/tier/upgrade/tier3', {
        residential_address: residentialAddress,
      });
    } catch (error) {
      throwApiError(error, 'Could not submit your address');
    }
  },
};
