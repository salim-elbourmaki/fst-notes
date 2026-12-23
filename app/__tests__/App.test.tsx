/**
 * @format
 */

import React from 'react';
import { Alert, TextInput } from 'react-native';
import * as Keychain from 'react-native-keychain';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaProvider: View, SafeAreaView: View };
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('renders correctly', async () => {
  await ReactTestRenderer.act(async () => {
    ReactTestRenderer.create(<App />);
  });
});

test('La déconnexion hors ligne remet le formulaire à zéro et retire le profil', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue({
    username: 'session', password: 'test-token', service: 'ma.fst.notes.session',
  } as Keychain.UserCredentials);
  jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce({ ok: true, json: async () => ({ user: { name: 'Profil-test' } }) } as Response)
    .mockResolvedValueOnce({ ok: true, json: async () => ({ grades: [] }) } as Response)
    .mockRejectedValueOnce(new Error('hors ligne'));

  let screen!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    screen = ReactTestRenderer.create(<App />);
  });
  expect(JSON.stringify(screen.toJSON())).toContain('Profil-test');
  await ReactTestRenderer.act(async () => {
    await screen.root.findAllByProps({ testID: 'logout' })[0].props.onPress();
  });
  expect(Keychain.resetGenericPassword).toHaveBeenCalled();
  expect(JSON.stringify(screen.toJSON())).not.toContain('Profil-test');
  const fields = screen.root.findAllByType(TextInput);
  expect(fields.map(field => field.props.value)).toEqual(['', '']);
  await ReactTestRenderer.act(() => screen.unmount());
});
