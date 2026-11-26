import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { toast } from 'sonner-native';

import { QUERY_KEYS, SUPPORT_EMAIL, SUPPORT_PHONE } from '@/constants';
import { ApiError } from '@/services/api';
import { authV2Service } from '@/services/auth-v2.service';
import {
  clearPendingRegistration,
  getPendingRegistration,
  type PendingRegistration,
} from '@/services/pending-registration';
import { useSignUpV2Store } from '@/stores/sign-up-v2.store';
import { completeV2Registration } from '@/utils/complete-v2-registration';

const NAVY = '#032252';
const POLL_INTERVAL_MS = 5000;
const SLOW_AFTER_MS = 30_000;

type Phase = 'polling' | 'finishing' | 'failed';

/**
 * Wema opens accounts asynchronously. This polls /register/status until the
 * account is ready and never re-submits register: a failed or expired result
 * goes to support, not a retry, so nobody ends up with two applications.
 */
export default function RegistrationPendingScreen() {
  const [record, setRecord] = useState<PendingRegistration | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>('polling');
  const [failure, setFailure] = useState('');
  const [slow, setSlow] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    getPendingRegistration().then((r) => {
      if (r) {
        setRecord(r);
      } else {
        router.replace('/welcome');
      }
    });
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    // Back would land on the submit screen, one tap away from a second register.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, []);

  const query = useQuery({
    queryKey: [QUERY_KEYS.REGISTRATION_STATUS, record?.registration_id],
    queryFn: () =>
      authV2Service.getRegistrationStatus({
        registration_id: record!.registration_id,
        claim_token: record!.claim_token,
      }),
    enabled: !!record && phase === 'polling',
    retry: false,
    gcTime: 0,
    // Backend rule: stop on anything that isn't a 202 pending.
    refetchInterval: (q) => {
      if (q.state.status === 'error') return false;
      const status = q.state.data?.status;
      return !status || status === 'pending' ? POLL_INTERVAL_MS : false;
    },
  });

  const unreachable =
    phase === 'polling' &&
    query.isError &&
    !query.isFetching &&
    !(query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 409));

  const restart = async () => {
    await clearPendingRegistration();
    useSignUpV2Store.getState().reset();
    toast.error('Your sign-up session expired', { description: 'Please start again.' });
    router.replace('/welcome');
  };

  const goToSignIn = async (message: string) => {
    await clearPendingRegistration();
    useSignUpV2Store.getState().reset();
    toast.success(message, { description: 'Sign in to continue.' });
    router.replace('/(sign-in)/sign-in');
  };

  const fail = async (message: string) => {
    await clearPendingRegistration();
    setFailure(message);
    setPhase('failed');
  };

  useEffect(() => {
    if (handled.current || !record) return;

    const err = query.error;
    if (err instanceof ApiError) {
      if (err.status === 409) {
        handled.current = true;
        void goToSignIn('Your account is ready');
      } else if (err.status === 404) {
        handled.current = true;
        void restart();
      }
      return;
    }

    const data = query.data;
    if (!data || data.status === 'pending') return;
    handled.current = true;

    if (data.status === 'completed' && data.access_token && data.refresh_token) {
      setPhase('finishing');
      void completeV2Registration(
        data.access_token,
        data.refresh_token,
        record.biometrics_enabled,
      );
    } else if (data.login_required || data.status === 'completed') {
      void goToSignIn('Your account is ready');
    } else {
      void fail(data.message || 'We could not open your account.');
    }
  }, [query.data, query.error, record]);

  if (phase === 'failed') {
    return (
      <SafeAreaView className="flex-1 bg-white px-6" edges={['top', 'bottom']}>
      <Stack.Screen options={{ gestureEnabled: false }} />
        <Animated.View
          entering={FadeInDown.duration(260).springify().damping(18)}
          className="flex-1 justify-center"
        >
          <View className="w-14 h-14 rounded-full bg-[#FEF2F2] items-center justify-center mb-6">
            <Feather name="x" size={26} color="#DC2626" />
          </View>
          <Text className="text-[22px] leading-7 font-bold text-[#032252] mb-2">
            {"We couldn't open your account"}
          </Text>
          <Text className="text-[14px] leading-[22px] text-[#4B5563] mb-1">{failure}</Text>
          <Text className="text-[14px] leading-[22px] text-[#4B5563]">
            {"Please don't sign up again yet. Contact support and we'll sort it out."}
          </Text>
        </Animated.View>

        <View className="gap-2 pb-4">
          <Pressable
            onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}
            className="rounded-full bg-[#F9B700] py-4 items-center active:opacity-90 active:scale-[0.98]"
          >
            <Text className="text-base font-semibold text-[#032252]">Call support</Text>
          </Pressable>
          <Pressable
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            className="py-3 items-center active:opacity-60"
          >
            <Text className="text-[15px] font-medium text-[#032252]">Email support</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              useSignUpV2Store.getState().reset();
              router.replace('/welcome');
            }}
            className="py-3 items-center active:opacity-60"
          >
            <Text className="text-[15px] text-[#6B7280]">Back to start</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white px-6" edges={['top', 'bottom']}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View className="flex-1 items-center justify-center">
        {unreachable ? (
          <View className="w-12 h-12 rounded-full bg-[#FFF7DB] items-center justify-center">
            <Feather name="wifi-off" size={22} color={NAVY} />
          </View>
        ) : (
          <ActivityIndicator size="large" color={NAVY} />
        )}
        <Animated.Text
          key={unreachable ? 'unreachable' : phase}
          entering={FadeIn.duration(200)}
          className="mt-6 text-[18px] font-semibold text-[#032252] text-center"
        >
          {unreachable
            ? "Couldn't check your account"
            : phase === 'finishing'
              ? 'Signing you in…'
              : 'Opening your account…'}
        </Animated.Text>
        <Text className="mt-2 text-[14px] leading-[22px] text-[#6B7280] text-center px-4">
          {unreachable
            ? 'Check your connection and try again. Your sign-up is still saved.'
            : slow && phase === 'polling'
              ? "The bank is taking longer than usual. You can close the app; we'll keep your place for up to 24 hours."
              : "This usually takes under a minute. You can close the app and we'll pick up where you left off."}
        </Text>
      </View>
      {unreachable ? (
        <Animated.View entering={FadeInDown.duration(220)} className="pb-4">
          <Pressable
            onPress={() => void query.refetch()}
            className="rounded-full bg-[#F9B700] py-4 items-center active:opacity-90 active:scale-[0.98]"
          >
            <Text className="text-base font-semibold text-[#032252]">Check again</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </SafeAreaView>
  );
}
