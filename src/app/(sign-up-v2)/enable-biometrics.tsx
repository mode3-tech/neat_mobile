import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { toast } from 'sonner-native';

import { authV2Service } from '@/services/auth-v2.service';
import { getPendingRegistration, savePendingRegistration } from '@/services/pending-registration';
import { useSignUpV2Store } from '@/stores/sign-up-v2.store';
import { completeV2Registration } from '@/utils/complete-v2-registration';
import { buildV2RegisterPayload } from '@/utils/register-v2-payload';
import { BackButton } from '@/components/ui/back-button';

const PRIMARY = '#F9B700';
const PRIMARY_TEXT = '#032252';

const WEMA_FACE_REQUIRED = /face biometric verification with wema is required/i;
const FACE_MISSING = 'Please complete the face check first.';

// Backend sends these exact messages; the fix lives several screens back, so
// link straight to it.
function errorFix(message: string) {
  if (/name must match/i.test(message)) {
    return { label: 'Fix my name', href: '/(sign-up-v2)/personal-details' } as const;
  }
  if (/date of birth must match/i.test(message)) {
    return { label: 'Fix date of birth', href: '/(sign-up-v2)/bvn-verification' } as const;
  }
  if (/bvn is not verified/i.test(message)) {
    return { label: 'Verify BVN again', href: '/(sign-up-v2)/bvn-verification' } as const;
  }
  if (WEMA_FACE_REQUIRED.test(message) || message === FACE_MISSING) {
    return { label: 'Redo face check', href: '/(sign-up-v2)/wema-face', redoFace: true } as const;
  }
  return null;
}

/**
 * The v2 submit screen. Register either completes here with tokens, or (Wema)
 * comes back `pending` and hands off to registration-pending to poll.
 *
 * The store is only reset once the account exists. A failed register leaves
 * everything in place so the user can retry — this sits behind ~19 typed
 * fields, and wiping them on a provider hiccup would be brutal. It is also kept
 * through `pending`, so the PIN can still be cached for biometrics at the end.
 */
export default function EnableBiometricsScreen() {
  const store = useSignUpV2Store();

  const [enabled, setEnabled] = useState(store.biometricsEnabled);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fix = errorFix(error);

  const handleToggle = (next: boolean) => {
    setEnabled(next);
    store.setBiometrics(next);
  };

  const handleComplete = async () => {
    if (loading) return;
    store.setBiometrics(enabled);
    setLoading(true);
    setError('');
    try {
      if (await getPendingRegistration()) {
        router.replace('/(sign-up-v2)/registration-pending');
        return;
      }

      const isWema = !!store.bvnVerificationId && !store.requiresProviderOtp;
      if (isWema && !store.wemaFaceVerified) {
        setError(FACE_MISSING);
        return;
      }

      const result = await authV2Service.register(buildV2RegisterPayload());

      if (result.status === 'completed' && result.access_token && result.refresh_token) {
        await completeV2Registration(result.access_token, result.refresh_token, enabled);
        return;
      }

      if (result.status === 'pending' && result.registration_id && result.claim_token) {
        await savePendingRegistration({
          registration_id: result.registration_id,
          claim_token: result.claim_token,
          biometrics_enabled: enabled,
        });
        router.replace('/(sign-up-v2)/registration-pending');
        return;
      }

      if (result.login_required) {
        store.reset();
        toast.success('Your account is ready', { description: 'Sign in to continue.' });
        router.replace('/(sign-in)/sign-in');
        return;
      }

      setError(result.message || 'We could not create your account. Please contact support.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View className="flex-row items-center gap-2 mt-4 mb-1.5">
        <BackButton className="" />
        <Text style={styles.title}>Enable Biometrics</Text>
      </View>
      <Text style={styles.subtitle}>Use fingerprint or Face ID</Text>

      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Enable</Text>
        <Switch
          value={enabled}
          onValueChange={handleToggle}
          trackColor={{ false: '#E5E7EB', true: PRIMARY_TEXT }}
          thumbColor="#fff"
          disabled={loading}
        />
      </View>

      <View style={styles.spacer} />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {fix && !loading ? (
        <Pressable
          onPress={() => {
            if ('redoFace' in fix) store.setWemaFaceVerified(false);
            router.dismissTo(fix.href);
          }}
          className="self-center mb-3 px-3 py-1.5 rounded-full active:opacity-60"
        >
          <Text className="text-[14px] font-semibold text-[#032252] underline">{fix.label}</Text>
        </Pressable>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.btnOuter}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleComplete}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={PRIMARY_TEXT} />
            ) : (
              <Text style={styles.primaryBtnText}>Complete Setup</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 22,
    lineHeight: 26,
    includeFontPadding: false,
    fontWeight: '700',
    color: PRIMARY_TEXT,
  },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 28,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  toggleLabel: {
    fontSize: 15,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  spacer: {
    flex: 1,
  },
  errorText: {
    fontSize: 13,
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 12,
  },
  footer: {
    paddingBottom: 16,
    gap: 12,
  },
  btnOuter: {
    borderWidth: 2,
    borderColor: 'rgba(249, 183, 0, 0.3)',
    borderRadius: 50,
    padding: 3,
  },
  primaryBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 46,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryBtnText: {
    color: PRIMARY_TEXT,
    fontSize: 16,
    fontWeight: '600',
  },
});
