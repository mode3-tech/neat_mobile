import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import { FaceCapture } from '@/components/features/kyc/FaceCapture';
import { QUERY_KEYS } from '@/constants';
import { tierService } from '@/services/tier.service';

export default function Tier2FaceScreen() {
  const queryClient = useQueryClient();

  // The bank can reject the upgrade after the face matched, so the tier shown
  // afterwards always comes from a fresh kyc-status, success or not.
  const verify = async (image: string) => {
    try {
      await tierService.validateNinFace(image);
    } finally {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.KYC_STATUS] });
    }
  };

  return (
    <FaceCapture
      title="Upgrade to Tier 2"
      subtitle="Take a quick selfie so we can match it to the NIN on your account."
      verifiedTitle="Upgrade submitted"
      verifiedBody="Your face matched your NIN and we've sent your Tier 2 upgrade to the bank. Your new level will show once the bank confirms it."
      continueLabel="Done"
      verify={verify}
      onContinue={() => router.back()}
    />
  );
}
