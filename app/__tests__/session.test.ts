import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import * as api from '../src/api';
import { API_ORIGIN } from '../src/config';

const options = { service: 'ma.fst.notes.session' };
const entry = { ...options, username: 'session', password: 'test-token' };

function response(status: number, body = {}) {
  return { status, ok: status >= 200 && status < 300, json: async () => body } as Response;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(
    entry as Keychain.UserCredentials,
  );
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('Connexion : seul le jeton rejoint le stockage sécurisé', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(response(200, {
    token: entry.password,
    user: { name: 'Test', email: 'test@example.test', cne: 'test' },
  }));
  expect(await api.login('test@example.test', 'test')).toEqual({ name: 'Test' });
  expect(Keychain.setGenericPassword).toHaveBeenCalledWith('session', entry.password, options);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});

test('Migration et restauration du profil depuis la session serveur', async () => {
  const http = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
    response(200, { user: { name: 'Test', id: 1 } }),
  );
  expect(await api.currentUser()).toEqual({ name: 'Test' });
  expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(['token', 'user', 'server']);
  expect(http).toHaveBeenCalledWith(API_ORIGIN + '/api/me', expect.anything());
});

test('Déconnexion : révocation authentifiée avant la suppression locale', async () => {
  const http = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    expect(Keychain.resetGenericPassword).not.toHaveBeenCalled();
    return response(204);
  });
  expect(await api.logout()).toBe(true);
  expect(http).toHaveBeenCalledWith(API_ORIGIN + '/api/logout', expect.objectContaining({
    method: 'POST', headers: { Authorization: 'Bearer test-token' },
  }));
  expect(Keychain.resetGenericPassword).toHaveBeenCalledWith(options);
});

test('Déconnexion hors ligne : suppression locale garantie', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('hors ligne'));
  expect(await api.logout()).toBe(false);
  expect(Keychain.resetGenericPassword).toHaveBeenCalledWith(options);
});

test('Notes personnelles : une réponse 401 clôt la session', async () => {
  const http = jest.spyOn(globalThis, 'fetch').mockResolvedValue(response(401));
  await expect(api.getGrades()).rejects.toBeInstanceOf(api.SessionExpired);
  expect(http).toHaveBeenCalledWith(API_ORIGIN + '/api/me/grades', expect.anything());
  expect(Keychain.resetGenericPassword).toHaveBeenCalledWith(options);
});

test('Une panne réseau pendant la restauration conserve le jeton', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('hors ligne'));
  await expect(api.currentUser()).rejects.toThrow('hors ligne');
  expect(Keychain.resetGenericPassword).not.toHaveBeenCalled();
});

test('Un 401 ferme la session même si le stockage sécurisé est indisponible', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(response(401));
  jest.mocked(Keychain.resetGenericPassword).mockRejectedValueOnce(new Error('stockage'));
  await expect(api.getGrades()).rejects.toMatchObject({ cleanupFailed: true });
});
