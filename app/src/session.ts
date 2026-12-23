import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';

const options = { service: 'ma.fst.notes.session' };

// Migration depuis la version initiale. Ne jamais réutiliser les anciennes valeurs.
export function removeLegacyData() {
  return AsyncStorage.multiRemove(['token', 'user', 'server']);
}

export async function saveToken(token: string) {
  const saved = await Keychain.setGenericPassword('session', token, options);
  if (!saved) {
    throw new Error('Échec du stockage sécurisé');
  }
}

export async function getToken(): Promise<string | null> {
  const entry = await Keychain.getGenericPassword(options);
  return entry ? entry.password : null;
}

export async function clearToken() {
  const cleared = await Keychain.resetGenericPassword(options);
  if (!cleared && (await getToken())) {
    throw new Error('Échec de suppression de la session');
  }
}
