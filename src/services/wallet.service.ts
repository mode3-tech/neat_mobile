import type {
  AddBeneficiaryPayload,
  Beneficiary,
  Bank,
  BulkTransferPayload,
  BulkTransferResponse,
  TransferPayload,
  TransferResult,
  ValidatedAccount,
} from '@/types/transfer.types';
import type { ApiEnvelope } from '@/types/api.types';
import { WEMA_BANK_CODE, WEMA_BANK_NAME } from '@/constants';
import { API_V2_ROOT } from '@/constants/signup-version';
import { api, throwApiError } from './api';

// Wema wallets list banks and resolve names through ALAT's v2 endpoints, which
// reject non-Wema wallets. Transfers themselves stay on v1 for everyone.
const walletPath = (path: string, isWema: boolean) =>
  isWema ? `${API_V2_ROOT}/wallet${path}` : `/wallet${path}`;

// ALAT may leave Wema out of its own list, and Wema-to-Wema transfers need it.
function withWemaPinned(banks: Bank[]): Bank[] {
  const wema = banks.find((b) => b.code === WEMA_BANK_CODE);
  const rest = banks.filter((b) => b.code !== WEMA_BANK_CODE);
  return [wema ?? { code: WEMA_BANK_CODE, name: WEMA_BANK_NAME }, ...rest];
}

// The /banks feed has returned the same code twice; the code is what routes a
// transfer, so the first entry wins.
function uniqueByCode(banks: Bank[]): Bank[] {
  const seen = new Set<string>();
  return banks.filter((b) => {
    if (seen.has(b.code)) return false;
    seen.add(b.code);
    return true;
  });
}

export const walletService = {
  getBanks: async (isWema = false): Promise<Bank[]> => {
    try {
      const response = await api.get<ApiEnvelope<Bank[]>>(walletPath('/banks', isWema));
      const banks = uniqueByCode(response.data.data ?? []);
      return isWema ? withWemaPinned(banks) : banks;
    } catch (error) {
      throwApiError(error, 'Failed to load banks');
    }
  },

  validateAccount: async (
    accountNumber: string,
    bankCode: string,
    isWema = false,
  ): Promise<ValidatedAccount> => {
    try {
      const response = await api.get<ApiEnvelope<ValidatedAccount>>(
        walletPath('/bank/details', isWema),
        { params: { account_number: accountNumber, bank_code: bankCode } },
      );
      return response.data.data;
    } catch (error) {
      throwApiError(error, 'Failed to fetch bank details');
    }
  },

  transfer: async (payload: TransferPayload): Promise<TransferResult> => {
    try {
      const response = await api.post<ApiEnvelope<TransferResult>>(
        '/wallet/transfer',
        payload,
      );
      return response.data.data;
    } catch (error) {
      throwApiError(error, 'Transfer failed');
    }
  },

  transferBulk: async (
    payload: BulkTransferPayload,
  ): Promise<BulkTransferResponse> => {
    try {
      const { data } = await api.post<BulkTransferResponse>(
        '/wallet/transfer/bulk',
        payload,
      );
      return data;
    } catch (error) {
      throwApiError(error, 'Bulk transfer failed');
    }
  },

  addBeneficiary: async (payload: AddBeneficiaryPayload): Promise<void> => {
    try {
      await api.post('/wallet/beneficiary', payload);
    } catch (error) {
      throwApiError(error, 'Failed to add beneficiary');
    }
  },

  getBeneficiaries: async (): Promise<Beneficiary[]> => {
    try {
      // This endpoint does NOT use the standard ApiEnvelope ({ data }).
      // It returns { status, message, beneficiaries }, so unwrap that key
      // and fall back to [] so callers never receive undefined.
      const response = await api.get<{ beneficiaries: Beneficiary[] }>(
        '/wallet/beneficiaries',
      );
      return response.data.beneficiaries ?? [];
    } catch (error) {
      throwApiError(error, 'Failed to load beneficiaries');
    }
  },
};
