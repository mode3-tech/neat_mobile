import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';

import { BackButton } from '@/components/ui/back-button';
import { PrimaryRefreshControl } from '@/components/ui/refresh-control';
import { useKycStatus } from '@/hooks/use-kyc-status';
import { getErrorMessage } from '@/utils/error';

// accountTier is a provider string ("Tier 2", "TIER2", "2"…); only the digit is
// relied on. Unparseable gives 0, which locks nothing, so an unexpected format
// can't strand the user.
function tierNumber(tier: string | undefined): number {
  const match = tier?.match(/\d/);
  return match ? Number(match[0]) : 0;
}

function StatusRow({ label, value, last }: { label: string; value?: string; last?: boolean }) {
  return (
    <View
      className={`flex-row justify-between gap-4 py-3 ${last ? '' : 'border-b border-[#EEF0F3]'}`}
    >
      <Text className="text-[13px] text-[#6B7280]">{label}</Text>
      <Text className="flex-1 text-right text-[13px] font-medium text-[#1A1A1A]">
        {value || '—'}
      </Text>
    </View>
  );
}

interface StepProps {
  level: number;
  title: string;
  body: string;
  done: boolean;
  locked: boolean;
  onPress: () => void;
}

function UpgradeStep({ level, title, body, done, locked, onPress }: StepProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={done || locked}
      className="flex-row items-center gap-4 rounded-2xl border border-[#EEF0F3] bg-white px-4 py-4 mb-3 active:bg-[#F9FAFB] active:scale-[0.99]"
    >
      <View
        className={`w-10 h-10 rounded-full items-center justify-center ${
          done ? 'bg-[#DCFCE7]' : 'bg-[#FFF7DB]'
        }`}
      >
        {done ? (
          <Feather name="check" size={18} color="#16A34A" />
        ) : (
          <Text className="text-[15px] font-bold text-[#032252]">{level}</Text>
        )}
      </View>
      <View className="flex-1">
        <Text className={`text-[15px] font-semibold ${locked ? 'text-[#9CA3AF]' : 'text-[#032252]'}`}>
          {title}
        </Text>
        <Text className="mt-0.5 text-[13px] leading-5 text-[#6B7280]">
          {done ? 'Completed' : locked ? `Complete Tier ${level - 1} first` : body}
        </Text>
      </View>
      {!done && !locked ? <Feather name="chevron-right" size={20} color="#9CA3AF" /> : null}
    </Pressable>
  );
}

export default function AccountUpgradeScreen() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useKycStatus();
  const tier = tierNumber(data?.accountTier);

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-2 mt-4 mb-1.5 px-6">
        <BackButton className="" />
        <Text
          className="text-[22px] leading-[26px] font-bold text-[#032252]"
          style={{ includeFontPadding: false }}
        >
          Account level
        </Text>
      </View>

      <ScrollView
        contentContainerClassName="px-6 pb-10"
        refreshControl={
          <PrimaryRefreshControl refreshing={isRefetching} onRefresh={() => refetch()} />
        }
      >
        <Text className="text-[13px] leading-5 text-[#6B7280] mb-6">
          Higher levels raise your transaction and balance limits.
        </Text>

        {isLoading ? (
          <View className="rounded-2xl bg-[#F6F7F9] h-[168px] mb-8" />
        ) : isError ? (
          <View className="rounded-2xl bg-[#FEF2F2] px-4 py-4 mb-8">
            <Text className="text-[13px] leading-5 text-[#B91C1C] mb-3">
              {getErrorMessage(error, 'Could not load your account level.')}
            </Text>
            <Pressable onPress={() => refetch()} className="self-start active:opacity-60">
              <Text className="text-[13px] font-semibold text-[#032252]">Try again</Text>
            </Pressable>
          </View>
        ) : (
          <Animated.View entering={FadeIn.duration(200)} className="mb-8">
            <View className="rounded-2xl bg-[#032252] px-5 py-5 mb-3">
              <Text className="text-xs font-medium uppercase tracking-wider text-white/60">
                Current level
              </Text>
              <Text className="mt-1 text-[28px] font-bold text-white">
                {data?.accountTier || 'Not available'}
              </Text>
            </View>
            <View className="rounded-2xl bg-[#F6F7F9] px-4">
              <StatusRow label="Account status" value={data?.accountStatus} />
              <StatusRow label="Restriction" value={data?.restrictionStatus} />
              <StatusRow
                label="Address verification"
                value={data?.addressVerificationStatus}
                last
              />
            </View>
          </Animated.View>
        )}

        <Text className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] mb-3">
          Upgrade
        </Text>
        <UpgradeStep
          level={2}
          title="Tier 2"
          body="Take a selfie to match your NIN."
          done={tier >= 2}
          locked={isLoading || isError}
          onPress={() => router.push('/(account-upgrade)/tier2-face')}
        />
        <UpgradeStep
          level={3}
          title="Tier 3"
          body="Add your home address for review."
          done={tier >= 3}
          locked={isLoading || isError || (tier > 0 && tier < 2)}
          onPress={() => router.push('/(account-upgrade)/tier3-address')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
