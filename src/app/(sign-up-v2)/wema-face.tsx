import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { WebView } from 'react-native-webview';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';

import { BackButton } from '@/components/ui/back-button';
import { QUERY_KEYS } from '@/constants';
import { authV2Service } from '@/services/auth-v2.service';
import { useSignUpV2Store } from '@/stores/sign-up-v2.store';
import { getErrorMessage } from '@/utils/error';

const NAVY = '#032252';
const ENTER = FadeInDown.duration(240).springify().damping(18);
const EXIT = FadeOut.duration(150);
const POLL_INTERVAL_MS = 2000;
const CONFIRM_TIMEOUT_MS = 20_000;

const CHECKLIST = [
  'Find a well-lit spot with your face clearly visible.',
  'Remove glasses, hats or anything covering your face.',
  'Follow the instructions on the next screen until it finishes.',
];

type Phase = 'idle' | 'webview' | 'confirming';

// React Native's built-in URL doesn't fully implement searchParams.
function parseQuery(url: string): Record<string, string> {
  const query = url.split('#')[0].split('?')[1] ?? '';
  const out: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const [rawKey, ...rest] = pair.split('=');
    const decode = (s: string) => {
      try {
        return decodeURIComponent(s.replace(/\+/g, ' '));
      } catch {
        return s;
      }
    };
    out[decode(rawKey)] = decode(rest.join('='));
  }
  return out;
}

/**
 * Wema's web app reports the result to the backend, so /wema/face-status is
 * the source of truth. The webview URL is only used as a hint that the page
 * has finished, so we can close it and wait for the backend.
 */
export default function WemaFaceScreen() {
  const bvn = useSignUpV2Store((s) => s.bvn);
  const verified = useSignUpV2Store((s) => s.wemaFaceVerified);
  const setVerified = useSignUpV2Store((s) => s.setWemaFaceVerified);

  const [url, setUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [attempt, setAttempt] = useState(0);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const status = useQuery({
    queryKey: [QUERY_KEYS.WEMA_FACE_STATUS, attempt],
    queryFn: () => authV2Service.getWemaFaceStatus(bvn),
    enabled: phase !== 'idle',
    gcTime: 0,
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === 'verified' || s === 'failed' ? false : POLL_INTERVAL_MS;
    },
  });

  const fail = (message: string) => {
    setUrl(null);
    setPhase('idle');
    setError(message);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  useEffect(() => {
    const s = status.data?.status;
    if (phase === 'idle' || !s) return;
    if (s === 'verified') {
      setUrl(null);
      setPhase('idle');
      setVerified(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (s === 'failed' && phase === 'confirming') {
      // Only trusted once the page is done: a failure from an earlier try
      // can still be on record while the new one is in progress.
      fail(status.data?.message || "Your face check didn't go through.");
    }
  }, [status.data, phase, setVerified]);

  useEffect(() => {
    if (phase !== 'confirming') return;
    const t = setTimeout(
      () => fail("We haven't received your face check result yet. Please try again."),
      CONFIRM_TIMEOUT_MS,
    );
    return () => clearTimeout(t);
  }, [phase]);

  const cancel = () => {
    setUrl(null);
    setPhase('idle');
  };

  useEffect(() => {
    if (phase !== 'webview') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      cancel();
      return true;
    });
    return () => sub.remove();
  }, [phase]);

  const start = async () => {
    if (starting) return;
    setError('');
    setStarting(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Camera permission is required to verify your identity.');
      }
      setVerified(false);
      const faceUrl = await authV2Service.getWemaFaceUrl(bvn);
      setAttempt((a) => a + 1);
      setUrl(faceUrl);
      setPhase('webview');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not start the face check.'));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setStarting(false);
    }
  };

  const onUrl = (current: string) => {
    if (phase !== 'webview') return;
    const q = parseQuery(current);
    if (q.success === 'false') {
      fail(q.error || "Your face check didn't go through.");
    } else if (q.success === 'true') {
      setUrl(null);
      setPhase('confirming');
    }
  };

  if (url && phase === 'webview') {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={['top', 'bottom']}>
        <View className="flex-row items-center justify-between px-4 py-2">
          <Pressable
            onPress={cancel}
            hitSlop={12}
            className="w-10 h-10 rounded-full items-center justify-center active:bg-[#F3F4F6]"
          >
            <Feather name="x" size={22} color={NAVY} />
          </Pressable>
          <Text className="text-[16px] font-semibold text-[#032252]">Face check</Text>
          <View className="w-10" />
        </View>

        <WebView
          source={{ uri: url }}
          style={{ flex: 1 }}
          incognito
          cacheEnabled={false}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grant"
          onNavigationStateChange={(nav) => onUrl(nav.url)}
          onLoadEnd={(e) => onUrl(e.nativeEvent.url)}
          onError={() =>
            fail('The face check page could not load. Check your connection and try again.')
          }
          startInLoadingState
          renderLoading={() => (
            <View className="absolute inset-0 items-center justify-center bg-white">
              <ActivityIndicator size="large" color={NAVY} />
            </View>
          )}
        />
      </SafeAreaView>
    );
  }

  if (phase === 'confirming') {
    return (
      <SafeAreaView className="flex-1 bg-white px-6" edges={['top', 'bottom']}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={NAVY} />
          <Animated.Text
            entering={FadeIn.duration(200)}
            className="mt-6 text-[18px] font-semibold text-[#032252] text-center"
          >
            Confirming your face check…
          </Animated.Text>
          <Text className="mt-2 text-[14px] leading-[22px] text-[#6B7280] text-center px-4">
            This only takes a few seconds.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'bottom']}>
      <View className="flex-1 px-6 pb-6">
        <View className="flex-row items-center gap-2 mt-4 mb-1.5">
          <BackButton className="" disabled={starting} />
          <Text
            className="text-[22px] leading-[26px] font-bold text-[#032252]"
            style={{ includeFontPadding: false }}
          >
            Verify your face
          </Text>
        </View>
        <Text className="text-[13px] leading-5 text-[#6B7280] mb-8">
          Our partner bank needs a quick face check to confirm it matches your BVN record.
        </Text>

        {verified ? (
          <Animated.View key="done" entering={ENTER} className="rounded-2xl bg-[#F0FDF4] px-5 py-5">
            <View className="flex-row items-center gap-2.5 mb-2">
              <View className="w-6 h-6 rounded-full bg-[#16A34A] items-center justify-center">
                <Feather name="check" size={14} color="#fff" />
              </View>
              <Text className="text-[15px] font-semibold text-[#15803D]">Face check complete</Text>
            </View>
            <Text className="text-[13px] leading-5 text-[#374151]">
              You can continue with your details.
            </Text>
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

        {error ? (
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
          onPress={verified ? () => router.push('/(sign-up-v2)/personal-details') : start}
          disabled={starting}
          className="rounded-full bg-[#F9B700] py-4 items-center active:opacity-90 active:scale-[0.98]"
        >
          {starting ? (
            <View className="flex-row items-center gap-2">
              <ActivityIndicator color={NAVY} />
              <Text className="text-[15px] font-medium text-[#032252]">Starting…</Text>
            </View>
          ) : (
            <Text className="text-base font-semibold text-[#032252]">
              {verified ? 'Continue' : error ? 'Try again' : 'Start face check'}
            </Text>
          )}
        </Pressable>
        {verified ? (
          <Pressable
            onPress={start}
            disabled={starting}
            className="mt-2 py-3 items-center active:opacity-60"
          >
            <Text className="text-[15px] font-medium text-[#032252]">Redo face check</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
