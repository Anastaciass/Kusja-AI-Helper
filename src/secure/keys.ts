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
  try {
    const value = await SecureStore.getItemAsync(account, OPTIONS);
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  } catch (error) {
    // A re-signed free Apple ID build can fail the keychain read. That must
    // not stop the database from opening. The stored value is never logged.
    const message = error instanceof Error ? error.message : 'keychain read failed';
    console.warn(`[kusja] keychain read failed for ${account}: ${message}`);
    return undefined;
  }
}

export async function loadAiKeys(): Promise<{ gemini?: string; mistral?: string }> {
  const [gemini, mistral] = await Promise.all([read(GEMINI_ACCOUNT), read(MISTRAL_ACCOUNT)]);
  return { gemini, mistral };
}

export async function saveAiKey(which: 'gemini' | 'mistral', value: string): Promise<void> {
  const account = which === 'gemini' ? GEMINI_ACCOUNT : MISTRAL_ACCOUNT;
  const trimmed = value.trim();
  try {
    if (!trimmed) {
      await SecureStore.deleteItemAsync(account, OPTIONS);
      return;
    }
    await SecureStore.setItemAsync(account, trimmed, OPTIONS);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'keychain write failed';
    console.warn(`[kusja] keychain write failed for ${account}: ${message}`);
  }
}

export async function clearAiKey(which: 'gemini' | 'mistral'): Promise<void> {
  const account = which === 'gemini' ? GEMINI_ACCOUNT : MISTRAL_ACCOUNT;
  try {
    await SecureStore.deleteItemAsync(account, OPTIONS);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'keychain delete failed';
    console.warn(`[kusja] keychain delete failed for ${account}: ${message}`);
  }
}
