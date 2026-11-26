import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';

import { BackButton } from '@/components/ui/back-button';
import { captureSelfie } from '@/utils/capture-selfie';
import { getErrorMessage } from '@/utils/error';

const NAVY = '#032252';

const ENTER = FadeInDown.duration(240).springify().damping(18);
const EXIT = FadeOut.duration(150);

const CHECKLIST = [
  'Find a well-lit spot with your face clearly visible.',
  'Remove glasses, hats or anything covering your face.',
  'Hold the phone at eye level and look straight at the camera.',
];

type Status = 'idle' | 'capturing' | 'verifying' | 'verified' | 'error';

interface FaceCaptureProps {
  title: string;
  subtitle: string;
  verifiedTitle: string;
  verifiedBody: string;
  continueLabel?: string;
  initiallyVerified?: boolean;
  /** Receives raw base64. Throw to show the error and offer a retake. */
  verify: (image: string) => Promise<void>;
  onContinue: () => void;
}

export function FaceCapture({
  title,
  subtitle,
  verifiedTitle,
  verifiedBody,
  continueLabel = 'Continue',
  initiallyVerified = false,
  verify,
  onContinue,
}: FaceCaptureProps) {
  const [status, setStatus] = useState<Status>(initiallyVerified ? 'verified' : 'idle');
  const [error, setError] = useState('');

  const busy = status === 'capturing' || status === 'verifying';
  const verified = status === 'verified';

  const fail = (message: string) => {
    setError(message);
    setStatus('error');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  const handleCapture = async () => {
    if (busy) return;
    setError('');
    setStatus('capturing');

    let image: string | null;
    try {
      image = await captureSelfie();
    } catch (err) {
      fail(getErrorMessage(err, 'Could not open the camera.'));
      return;
    }
    if (!image) {
      setStatus('idle');
      return;
    }

    setStatus('verifying');
    try {
      await verify(image);
      setStatus('verified');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      fail(getErrorMessage(err, 'We could not match your face. Please try again.'));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'bottom']}>
      <View className="flex-1 px-6 pb-6">
        <View className="flex-row items-center gap-2 mt-4 mb-1.5">
          <BackButton className="" disabled={busy} />
          <Text
            className="text-[22px] leading-[26px] font-bold text-[#032252]"
            style={{ includeFontPadding: false }}
          >
            {title}
          </Text>
        </View>
        <Text className="text-[13px] leading-5 text-[#6B7280] mb-8">{subtitle}</Text>

        {verified ? (
          <Animated.View
            key="verified"
            entering={ENTER}
            className="rounded-2xl bg-[#F0FDF4] px-5 py-5"
          >
            <View className="flex-row items-center gap-2.5 mb-2">
              <View className="w-6 h-6 rounded-full bg-[#16A34A] items-center justify-center">
                <Feather name="check" size={14} color="#fff" />
              </View>
              <Text className="text-[15px] font-semibold text-[#15803D]">{verifiedTitle}</Text>
            </View>
            <Text className="text-[13px] leading-5 text-[#374151]">{verifiedBody}</Text>
          </Animated.View>
        ) : (
          <Animated.View key="checklist" entering={FadeIn.duration(200)} exiting={EXIT}>
            <Text className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] mb-3">
              Before you start
            </Text>
            <View className="gap-3">
              {CHECKLIST.map((item, i) => (
                <View key={item} className="flex-row gap-3">
                  <View className="w-6 h-6 rounded-full bg-[#FFF7DB] items-center justify-center">
                    <Text className="text-xs font-bold text-[#032252]">{i + 1}</Text>
                  </View>
                  <Text className="flex-1 text-[14px] leading-6 text-[#374151]">{item}</Text>
                </View>
              ))}
            </View>
          </Animated.View>
        )}

        {status === 'error' && error ? (
          <Animated.View
            key={error}
            entering={ENTER}
            exiting={EXIT}
            className="flex-row gap-2.5 mt-6 rounded-xl bg-[#FEF2F2] px-4 py-3"
          >
            <Feather name="alert-circle" size={16} color="#DC2626" style={{ marginTop: 2 }} />
            <Text className="flex-1 text-[13px] leading-5 text-[#B91C1C]">{error}</Text>
          </Animated.View>
        ) : null}

        <View className="flex-1" />

        <Pressable
          onPress={verified ? onContinue : handleCapture}
          disabled={busy}
          className="rounded-full bg-[#F9B700] py-4 items-center active:opacity-90 active:scale-[0.98]"
        >
          {busy ? (
            <View className="flex-row items-center gap-2">
              <ActivityIndicator color={NAVY} />
              <Text className="text-[15px] font-medium text-[#032252]">
                {status === 'capturing' ? 'Opening camera…' : 'Verifying…'}
              </Text>
            </View>
          ) : (
            <Text className="text-base font-semibold text-[#032252]">
              {verified ? continueLabel : status === 'error' ? 'Retake selfie' : 'Take selfie'}
            </Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
