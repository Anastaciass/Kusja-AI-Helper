import * as SecureStore from 'expo-secure-store';

/**
 * Default keychain item. No `accessGroup`: a free Apple ID cannot use
 * keychain access groups, and expo-secure-store does not need one.
 * THIS_DEVICE_ONLY keeps the key off a restored backup on another device.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const GEMINI_ACCOUNT = 'kusja.gemini';
export const MISTRAL_ACCOUNT = 'kusja.mistral';

async function read(account: string): Promise<string | undefined> {
  const value = await SecureStore.getItemAsync(account, OPTIONS);
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export async function loadAiKeys(): Promise<{ gemini?: string; mistral?: string }> {
  const [gemini, mistral] = await Promise.all([read(GEMINI_ACCOUNT), read(MISTRAL_ACCOUNT)]);
  return { gemini, mistral };
}

export async function saveAiKey(which: 'gemini' | 'mistral', value: string): Promise<void> {
  const account = which === 'gemini' ? GEMINI_ACCOUNT : MISTRAL_ACCOUNT;
  const trimmed = value.trim();
  if (!trimmed) {
    await SecureStore.deleteItemAsync(account, OPTIONS);
    return;
  }
  await SecureStore.setItemAsync(account, trimmed, OPTIONS);
}

export async function clearAiKey(which: 'gemini' | 'mistral'): Promise<void> {
  const account = which === 'gemini' ? GEMINI_ACCOUNT : MISTRAL_ACCOUNT;
  await SecureStore.deleteItemAsync(account, OPTIONS);
}
