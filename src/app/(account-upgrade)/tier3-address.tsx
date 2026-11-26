import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';

import { BackButton } from '@/components/ui/back-button';
import { QUERY_KEYS } from '@/constants';
import { tierService } from '@/services/tier.service';
import { getErrorMessage } from '@/utils/error';

import type { ResidentialAddress } from '@/types/tier.types';

const COUNTRY = 'Nigeria';

type FieldKey =
  | 'building_number'
  | 'street'
  | 'apartment'
  | 'city'
  | 'lga'
  | 'state'
  | 'landmark'
  | 'postal_code';

const FIELDS: { key: FieldKey; label: string; placeholder: string; required: boolean }[] = [
  { key: 'building_number', label: 'House / building number', placeholder: 'e.g. 12', required: true },
  { key: 'street', label: 'Street', placeholder: 'e.g. Broad Street', required: true },
  { key: 'apartment', label: 'Flat or apartment', placeholder: 'Optional', required: false },
  { key: 'city', label: 'City / town', placeholder: 'e.g. Lagos', required: true },
  { key: 'lga', label: 'Local government area', placeholder: 'e.g. Lagos Island', required: true },
  { key: 'state', label: 'State', placeholder: 'e.g. Lagos', required: true },
  { key: 'landmark', label: 'Nearest landmark', placeholder: 'Optional', required: false },
  { key: 'postal_code', label: 'Postal code', placeholder: 'Optional', required: false },
];

const EMPTY: Record<FieldKey, string> = {
  building_number: '',
  street: '',
  apartment: '',
  city: '',
  lga: '',
  state: '',
  landmark: '',
  postal_code: '',
};

function buildAddress(v: Record<FieldKey, string>): ResidentialAddress {
  const t = (s: string) => s.trim();
  const line1 = [t(v.building_number), t(v.street)].join(' ');
  const full_address = [line1, t(v.apartment), t(v.city), t(v.lga), t(v.state)]
    .filter(Boolean)
    .join(', ');
  return {
    building_number: t(v.building_number),
    street: t(v.street),
    city: t(v.city),
    state: t(v.state),
    lga: t(v.lga),
    country: COUNTRY,
    full_address,
    apartment: t(v.apartment),
    landmark: t(v.landmark),
    postal_code: t(v.postal_code),
  };
}

export default function Tier3AddressScreen() {
  const queryClient = useQueryClient();
  const [values, setValues] = useState(EMPTY);
  const [focused, setFocused] = useState<FieldKey | null>(null);

  const mutation = useMutation({
    mutationFn: () => tierService.upgradeTier3(buildAddress(values)),
    onSuccess: () => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.KYC_STATUS] });
    },
  });

  const canSubmit = FIELDS.every((f) => !f.required || values[f.key].trim() !== '');
  const busy = mutation.isPending;

  if (mutation.isSuccess) {
    return (
      <SafeAreaView className="flex-1 bg-white px-6" edges={['top', 'bottom']}>
        <Animated.View
          entering={FadeInDown.duration(260).springify().damping(18)}
          className="flex-1 justify-center"
        >
          <View className="w-14 h-14 rounded-full bg-[#DCFCE7] items-center justify-center mb-6">
            <Feather name="check" size={26} color="#16A34A" />
          </View>
          <Text className="text-[22px] leading-7 font-bold text-[#032252] mb-2">
            Submitted for review
          </Text>
          <Text className="text-[14px] leading-[22px] text-[#4B5563]">
            {"The bank has received your address. Your account level will update once they've reviewed it, which can take a little while."}
          </Text>
        </Animated.View>
        <Pressable
          onPress={() => router.back()}
          className="mb-4 rounded-full bg-[#F9B700] py-4 items-center active:opacity-90 active:scale-[0.98]"
        >
          <Text className="text-base font-semibold text-[#032252]">Done</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'bottom']}>
      <KeyboardAwareScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={20}
      >
        <View className="flex-row items-center gap-2 mt-4 mb-1.5">
          <BackButton className="" disabled={busy} />
          <Text
            className="text-[22px] leading-[26px] font-bold text-[#032252]"
            style={{ includeFontPadding: false }}
          >
            Upgrade to Tier 3
          </Text>
        </View>
        <Text className="text-[13px] leading-5 text-[#6B7280] mb-7">
          Enter the address where you live now. The bank will verify it.
        </Text>

        {FIELDS.map((f) => (
          <View key={f.key} className="mb-4">
            <Text className="text-[13px] font-semibold text-[#374151] mb-2">{f.label}</Text>
            <TextInput
              value={values[f.key]}
              onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
              onFocus={() => setFocused(f.key)}
              onBlur={() => setFocused((k) => (k === f.key ? null : k))}
              placeholder={f.placeholder}
              placeholderTextColor="#9CA3AF"
              editable={!busy}
              autoCapitalize={f.key === 'postal_code' ? 'none' : 'words'}
              keyboardType={f.key === 'postal_code' ? 'number-pad' : 'default'}
              className={`rounded-xl px-4 py-[15px] text-[15px] text-[#1A1A1A] border-[1.5px] ${
                focused === f.key ? 'bg-white border-[#032252]' : 'bg-[#F5F5F5] border-transparent'
              }`}
            />
          </View>
        ))}

        <View className="mb-4">
          <Text className="text-[13px] font-semibold text-[#374151] mb-2">Country</Text>
          <View className="rounded-xl px-4 py-[15px] bg-[#F5F5F5]">
            <Text className="text-[15px] text-[#6B7280]">{COUNTRY}</Text>
          </View>
        </View>

        {mutation.isError ? (
          <Animated.View
            entering={FadeInDown.duration(220)}
            className="flex-row gap-2.5 mt-2 rounded-xl bg-[#FEF2F2] px-4 py-3"
          >
            <Feather name="alert-circle" size={16} color="#DC2626" style={{ marginTop: 2 }} />
            <Text className="flex-1 text-[13px] leading-5 text-[#B91C1C]">
              {getErrorMessage(mutation.error, 'Could not submit your address.')}
            </Text>
          </Animated.View>
        ) : null}

        <View className="flex-1 min-h-6" />

        <Pressable
          onPress={() => mutation.mutate()}
          disabled={!canSubmit || busy}
          className={`mt-6 rounded-full py-4 items-center active:scale-[0.98] ${
            canSubmit ? 'bg-[#F9B700] active:opacity-90' : 'bg-[#E5E7EB]'
          }`}
        >
          {busy ? (
            <ActivityIndicator color="#032252" />
          ) : (
            <Text
              className={`text-base font-semibold ${canSubmit ? 'text-[#032252]' : 'text-[#9CA3AF]'}`}
            >
              Submit address
            </Text>
          )}
        </Pressable>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}
