import * as SecureStore from 'expo-secure-store';

const PENDING_REGISTRATION_KEY = 'pending_registration_v2';

export interface PendingRegistration {
  registration_id: string;
  claim_token: string;
  biometrics_enabled: boolean;
}

// Kept in memory as well, so a failed SecureStore write can't strand the
// user mid-pending and tempt them into registering a second time.
let current: PendingRegistration | null = null;

export async function savePendingRegistration(record: PendingRegistration): Promise<void> {
  current = record;
  try {
    await SecureStore.setItemAsync(PENDING_REGISTRATION_KEY, JSON.stringify(record));
  } catch {
    // only costs resume-after-relaunch
  }
}

export async function getPendingRegistration(): Promise<PendingRegistration | null> {
  if (current) return current;
  try {
    const raw = await SecureStore.getItemAsync(PENDING_REGISTRATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingRegistration>;
    if (!parsed.registration_id || !parsed.claim_token) return null;
    return {
      registration_id: parsed.registration_id,
      claim_token: parsed.claim_token,
      biometrics_enabled: parsed.biometrics_enabled === true,
    };
  } catch {
    return null;
  }
}

export async function clearPendingRegistration(): Promise<void> {
  current = null;
  try {
    await SecureStore.deleteItemAsync(PENDING_REGISTRATION_KEY);
  } catch {
    // best-effort; a stale record is dropped on the next 404 anyway
  }
}
