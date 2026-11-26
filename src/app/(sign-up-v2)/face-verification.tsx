import { router } from 'expo-router';

import { FaceCapture } from '@/components/features/kyc/FaceCapture';
import { authV2Service } from '@/services/auth-v2.service';
import { useSignUpV2Store } from '@/stores/sign-up-v2.store';

export default function FaceVerificationScreen() {
  const bvn = useSignUpV2Store((s) => s.bvn);
  const bvnVerificationId = useSignUpV2Store((s) => s.bvnVerificationId);
  const bvnFaceVerificationId = useSignUpV2Store((s) => s.bvnFaceVerificationId);
  const setBvnFaceVerificationId = useSignUpV2Store((s) => s.setBvnFaceVerificationId);

  const verify = async (image: string) => {
    if (!bvnVerificationId) {
      throw new Error('Your BVN check has expired. Go back and verify your BVN again.');
    }
    const result = await authV2Service.validateBvnWithFace({
      verification_id: bvnVerificationId,
      bvn,
      image,
    });
    setBvnFaceVerificationId(result.bvn_w_face_verification_id);
  };

  return (
    <FaceCapture
      title="Verify your face"
      subtitle="Take a quick selfie so we can confirm it matches the photo on your BVN record."
      verifiedTitle="Face matched"
      verifiedBody="Your selfie matches your BVN record. You can continue with your details."
      initiallyVerified={!!bvnFaceVerificationId}
      verify={verify}
      onContinue={() => router.push('/(sign-up-v2)/personal-details')}
    />
  );
}
