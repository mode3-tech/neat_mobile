import { router } from 'expo-router';

import { storeTransactionPin } from '@/services/biometric.service';
import { clearPendingRegistration } from '@/services/pending-registration';
import { useAuthStore } from '@/stores/auth.store';
import { useSignUpV2Store } from '@/stores/sign-up-v2.store';

/**
 * Signs the new user in once v2 registration reports `completed` with tokens.
 * authV2Service has already written the tokens to SecureStore; this brings the
 * in-memory session in line and leaves the signup flow.
 *
 * After a relaunch mid-pending the signup store is empty, so there is no PIN
 * to cache for biometrics. That only costs one manual PIN entry later.
 */
export async function completeV2Registration(
  accessToken: string,
  refreshToken: string,
  biometricsEnabled: boolean,
): Promise<void> {
  const auth = useAuthStore.getState();
  auth.setTokens(accessToken, refreshToken);
  auth.setBiometricsEnabled(biometricsEnabled);

  const pin = useSignUpV2Store.getState().transactionPin;
  if (biometricsEnabled && pin) {
    try {
      await storeTransactionPin(pin);
    } catch {
      // Non-blocking — biometrics just won't be available until next manual login
    }
  }

  await clearPendingRegistration();
  useSignUpV2Store.getState().reset();
  router.replace('/(sign-up)/registration-success');
}
