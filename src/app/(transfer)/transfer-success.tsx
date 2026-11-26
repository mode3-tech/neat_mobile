import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { HeaderScreen } from '@/components/ui/header-screen';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import ViewShot, { captureRef } from 'react-native-view-shot';
import * as Print from 'expo-print';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';

import { SuccessCelebration } from '@/components/ui/success-celebration';
import { useIsWemaWallet } from '@/hooks/use-is-wema-wallet';
import { useTransferStatus, type TransferOutcome } from '@/hooks/use-transfer-status';
import { refreshAfterMoneyMovement } from '@/utils/money-movement-refresh';
import { walletService } from '@/services/wallet.service';
import { useTransferStore } from '@/stores/transfer.store';
import { ReceiptCard } from '@/components/features/transaction/ReceiptCard';
import { buildAmountRows, buildReceiptHtml, shareFile } from '@/utils/receipt';
import {
  formatNairaDecimal,
  formatNairaWhole,
  formatTransactionDateTime,
} from '@/utils/format';

const OUTCOME_COPY: Record<
  TransferOutcome,
  { headline: string; label: string; color: string; note: string }
> = {
  processing: {
    headline: 'Transfer processing',
    label: 'Processing',
    color: '#D97706',
    note: "The bank has accepted your transfer and is processing it. We'll update this screen when it's done, and you can also follow it in your transactions.",
  },
  successful: {
    headline: 'Transfer successful',
    label: 'Successful',
    color: '#16A34A',
    note: 'The recipient account is expected to be credited within 5 minutes, subject to notification by the bank.',
  },
  failed: {
    headline: 'Transfer failed',
    label: 'Failed',
    color: '#DC2626',
    note: "The bank couldn't complete this transfer. If your balance was debited, contact support with the transaction ID.",
  },
};

export default function TransferSuccessScreen() {
  const store = useTransferStore();
  const result = store.transferResult;
  const queryClient = useQueryClient();
  // Wema transfers settle after the request returns; Providus ones are final.
  const isWema = useIsWemaWallet();
  const polledOutcome = useTransferStatus(result?.reference, isWema);
  const outcome: TransferOutcome = isWema ? polledOutcome : 'successful';
  const copy = OUTCOME_COPY[outcome];
  const hasNavigatedAway = useRef(false);
  const { width: screenWidth } = useWindowDimensions();

  const viewShotRef = useRef<ViewShot>(null);
  const [beneficiaryAdded, setBeneficiaryAdded] = useState(false);
  const [addingBeneficiary, setAddingBeneficiary] = useState(false);
  // Capture the receipt time once so it doesn't drift across re-renders.
  const [receiptDate] = useState(() => new Date());

  const handleBack = () => {
    if (hasNavigatedAway.current) return;
    hasNavigatedAway.current = true;
    store.reset();
    router.replace('/Dashboard');
  };

  // Guard: redirect if accessed without transfer result (direct navigation)
  useEffect(() => {
    if (!result) {
      handleBack();
    }
  }, []);

  const settledOnce = useRef(false);
  useEffect(() => {
    if (!isWema || outcome === 'processing' || settledOnce.current) return;
    settledOnce.current = true;
    refreshAfterMoneyMovement(queryClient);
    void Haptics.notificationAsync(
      outcome === 'successful'
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error,
    );
  }, [isWema, outcome, queryClient]);

  if (!result) return null;

  // The headline amount is what the recipient receives; the wallet is debited
  // amount + charges + VAT. Without the breakdown the receipt doesn't reconcile
  // with what the user sees leave their balance.
  const amountRows = buildAmountRows({
    amount: result.amount,
    charges: result.charges,
    vat: result.vat,
    total: result.total,
  });

  const detailRows: { label: string; value: string; valueColor?: string }[] = [
    ...(store.senderName
      ? [{ label: 'Sender', value: store.senderName }]
      : []),
    { label: 'Name', value: store.accountName },
    { label: 'Account No.', value: store.accountNumber },
    { label: 'Bank Name', value: store.bankName },
    ...amountRows,
    { label: 'Session ID', value: result.sessionId },
    { label: 'Transaction ID', value: result.transactionReference },
    { label: 'Transaction Status', value: copy.label, valueColor: copy.color },
    ...(store.narration
      ? [{ label: 'Remark', value: store.narration }]
      : []),
  ];

  const handleShareAsImage = async () => {
    try {
      const uri = await viewShotRef.current?.capture?.();
      if (uri) await shareFile(uri);
    } catch {
      // user cancelled or error
    }
  };

  const handleShareAsPdf = async () => {
    try {
      // Capture the off-screen receipt as a data-URI and wrap it in a PDF —
      // keeps the PDF pixel-identical to the receipt design (logo included).
      const dataUri = await captureRef(viewShotRef, {
        format: 'png',
        quality: 1,
        result: 'data-uri',
      });
      const { uri } = await Print.printToFileAsync({
        html: buildReceiptHtml(dataUri),
      });
      await shareFile(uri);
    } catch {
      // user cancelled or error
    }
  };

  const handleAddBeneficiary = async () => {
    if (beneficiaryAdded || addingBeneficiary) return;
    setAddingBeneficiary(true);
    try {
      await walletService.addBeneficiary({
        bank_code: store.bankCode,
        account_number: store.accountNumber,
        account_name: store.accountName,
        // wallet_id: 'WLT-001',
      });
      setBeneficiaryAdded(true);
    } catch {
      // silent — user can retry
    } finally {
      setAddingBeneficiary(false);
    }
  };

  return (
    <HeaderScreen padded={false}>
      {/*
        Off-screen receipt — kept mounted purely as the capture source for
        Share Image / Download PDF. Rendered far off-screen with a fixed width
        and collapsable={false} so react-native-view-shot can snapshot it
        reliably on both iOS and Android.
      */}
      <View
        style={{ position: 'absolute', left: -9999, top: 0, width: screenWidth - 48 }}
        collapsable={false}
        pointerEvents="none"
      >
        <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1 }}>
          <ReceiptCard
            amount={formatNairaDecimal(result.amount)}
            statusLabel={copy.label}
            date={formatTransactionDateTime(receiptDate.toISOString())}
            rows={detailRows}
          />
        </ViewShot>
      </View>

      {/* Done */}
      <View className="px-6 pt-2 flex-row justify-end">
        <TouchableOpacity onPress={handleBack} hitSlop={8} activeOpacity={0.7}>
          <Text className="text-base font-semibold text-[#032252]">Done</Text>
        </TouchableOpacity>
      </View>

      {/* Celebration */}
      <View className="flex-1 px-6 items-center pt-4">
        {outcome === 'successful' ? (
          <SuccessCelebration />
        ) : (
          <Animated.View
            key={outcome}
            entering={FadeInDown.duration(260).springify().damping(18)}
            className="w-20 h-20 rounded-full items-center justify-center"
            style={{ backgroundColor: outcome === 'failed' ? '#FEF2F2' : '#FFFBEB' }}
          >
            {outcome === 'failed' ? (
              <Feather name="x" size={34} color={copy.color} />
            ) : (
              <ActivityIndicator size="large" color={copy.color} />
            )}
          </Animated.View>
        )}

        <Animated.Text
          key={copy.headline}
          entering={FadeIn.duration(200)}
          className="text-[15px] text-[#6B7280] text-center mt-4"
        >
          {copy.headline}
        </Animated.Text>
        <Text className="text-[28px] font-bold text-[#1A1A1A] text-center mt-1">
          {formatNairaWhole(result.amount)}
        </Text>

        <View className="bg-[#E8EEF7] border border-[#032252]/30 rounded-[14px] px-4 py-4 mt-6 w-full">
          <Text className="text-[13px] text-[#032252] text-center leading-5">
            {copy.note}
          </Text>
        </View>

        {/* Actions */}
        <View className="flex-row justify-around mt-10 w-full">
          {/* Add to Beneficiary */}
          <TouchableOpacity
            className="items-center w-20"
            onPress={handleAddBeneficiary}
            disabled={beneficiaryAdded}
          >
            <View className="w-14 h-14 rounded-2xl bg-[#E8EEF7] items-center justify-center mb-2">
              {addingBeneficiary ? (
                <ActivityIndicator size="small" color="#032252" />
              ) : (
                <MaterialCommunityIcons
                  name={beneficiaryAdded ? 'check-circle' : 'account-plus-outline'}
                  size={22}
                  color="#032252"
                />
              )}
            </View>
            <Text className="text-xs text-[#374151] text-center">
              {beneficiaryAdded ? 'Added' : `Add to${'\n'}Beneficiary`}
            </Text>
          </TouchableOpacity>

          {/* Share as Image */}
          <TouchableOpacity
            className="items-center w-20"
            onPress={handleShareAsImage}
          >
            <View className="w-14 h-14 rounded-2xl bg-[#E8EEF7] items-center justify-center mb-2">
              <MaterialCommunityIcons
                name="image-outline"
                size={22}
                color="#032252"
              />
            </View>
            <Text className="text-xs text-[#374151] text-center">
              Share{'\n'}Image
            </Text>
          </TouchableOpacity>

          {/* Download PDF */}
          <TouchableOpacity
            className="items-center w-20"
            onPress={handleShareAsPdf}
          >
            <View className="w-14 h-14 rounded-2xl bg-[#E8EEF7] items-center justify-center mb-2">
              <MaterialCommunityIcons
                name="file-pdf-box"
                size={22}
                color="#032252"
              />
            </View>
            <Text className="text-xs text-[#374151] text-center">
              Download{'\n'}PDF
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </HeaderScreen>
  );
}
