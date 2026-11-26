import { Stack } from 'expo-router';

export default function AccountUpgradeLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        statusBarStyle: 'dark',
      }}
    />
  );
}
