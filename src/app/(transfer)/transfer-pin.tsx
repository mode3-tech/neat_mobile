import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { toast } from 'sonner-native';
import { useQueryClient } from '@tanstack/react-query';

import { PinKeypadScreen } from '@/components/ui/pin-keypad-screen';
import { refreshAfterMoneyMovement } from '@/utils/money-movement-refresh';
import { useBiometricAuth } from '@/hooks/use-biometric-auth';
import { useIsWemaWallet } from '@/hooks/use-is-wema-wallet';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { ApiError } from '@/services/api';
import { walletService } from '@/services/wallet.service';
import { useTransferStore } from '@/stores/transfer.store';
import { getErrorMessage } from '@/utils/error';

export default function TransferPinScreen() {
  const store = useTransferStore();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const isWema = useIsWemaWallet();
  const {
    isBiometricReady,
    biometryType,
    authenticating,
    authenticateWithBiometric,
    onManualPinSuccess,
  } = useBiometricAuth();

  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Synchronous re-entry guard; `submitting` only updates on the next render.
  const inFlight = useRef(false);

  // Guard: redirect back if the store is empty (direct navigation)
  useEffect(() => {
    if (!store.accountNumber) {
      router.back();
    }
  }, []);

  const parsedAmount = parseInt(store.amount, 10) || 0;

  const submitTransfer = async (transactionPin: string) => {
    if (inFlight.current) return;
    // There is no button left to grey out, so the offline check lives here.
    if (isOffline) {
      toast.error('No internet connection', {
        description: 'Reconnect and try again.',
      });
      setPin('');
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    try {
      const transfer = await walletService.transfer({
        amount: parsedAmount,
        sort_code: store.bankCode,
        account_number: store.accountNumber,
        narration: store.narration,
        account_name: store.accountName,
        metadata: {},
        transaction_pin: transactionPin,
      });

      await onManualPinSuccess(transactionPin);
      // Drops the activation-cap allowance too, so the next transfer screen
      // pre-validates against fresh numbers.
      refreshAfterMoneyMovement(queryClient);
      store.setTransferResult(transfer);
      setPin('');
      // replace, not push — keeps a screen holding a live PIN out of the back stack.
      router.replace('/(transfer)/transfer-success');
    } catch (err: unknown) {
      // No HTTP response means we can't tell whether ALAT took the transfer,
      // and every send is a fresh debit. Point at the history, not a retry.
      if (isWema && err instanceof ApiError && err.status === undefined) {
        toast.warning("We couldn't confirm this transfer", {
          description: 'Check your transactions before trying again.',
        });
        refreshAfterMoneyMovement(queryClient);
        store.reset();
        router.replace('/Dashboard');
        return;
      }
      toast.error('Transfer failed', { description: getErrorMessage(err) });
      // Clear so the user can retry; a full tray has no way to accept input.
      setPin('');
      // Only cleared on the failure path. On success the screen is already
      // being replaced, and dropping `submitting` there would re-render the
      // tray during teardown — and keep the spinner up through the transition.
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const handleBiometric = async () => {
    if (authenticating || submitting) return;
    const storedPin = await authenticateWithBiometric();
    if (!storedPin) {
      toast.error('Authentication failed', {
        description: 'Biometric authentication failed. Please use your PIN.',
      });
      return;
    }
    submitTransfer(storedPin);
  };

  return (
    <PinKeypadScreen
      value={pin}
      onChange={setPin}
      onComplete={submitTransfer}
      submitting={submitting}
      disabled={authenticating}
      onBiometric={isBiometricReady ? handleBiometric : undefined}
      biometryType={biometryType}
    />
  );
}
