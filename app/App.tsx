/**
 * FST Notes — consultation des notes (Faculté des Sciences et Techniques de Tanger)
 *
 * @format
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as api from './src/api';

export default function App() {
  const [user, setUser] = useState<api.User | null>(null);
  const [busy, setBusy] = useState(true);

  const onExpired = useCallback((error: api.SessionExpired) => {
    setUser(null);
    if (error.cleanupFailed) {
      Alert.alert('Stockage sécurisé', 'Impossible de confirmer la suppression locale du jeton.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.currentUser().then(profile => {
      if (active) {
        setUser(profile);
      }
    }).catch(error => {
      if (!active) {
        return;
      }
      if (error instanceof api.SessionExpired) {
        onExpired(error);
      } else {
        Alert.alert('Session indisponible', 'Vérifiez votre connexion et le stockage sécurisé.');
      }
    }).finally(() => {
      if (active) {
        setBusy(false);
      }
    });
    return () => { active = false; };
  }, [onExpired]);

  const logout = async () => {
    setBusy(true);
    try {
      if (!(await api.logout())) {
        Alert.alert('Déconnexion locale', 'La révocation à distance n’a pas pu être confirmée.');
      }
    } catch {
      Alert.alert('Stockage sécurisé', 'Impossible de confirmer la suppression locale du jeton.');
    } finally {
      setUser(null);
      setBusy(false);
    }
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.fill}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : user ? (
          <GradesScreen user={user} onLogout={logout} onExpired={onExpired} />
        ) : (
          <LoginScreen onLogin={setUser} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function LoginScreen({ onLogin }: { onLogin: (u: api.User) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setPending(true);
    try {
      onLogin(await api.login(email.trim(), password));
    } catch {
      Alert.alert('Connexion impossible', 'Vérifiez vos identifiants et votre connexion.');
    } finally {
      setPassword('');
      setPending(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.login} keyboardShouldPersistTaps="handled">
      <Text style={styles.brand}>FST Notes</Text>
      <Text style={styles.subtitle}>Faculté des Sciences et Techniques de Tanger</Text>
      <View style={styles.card}>
        <Text style={styles.label}>E-mail</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Text style={styles.label}>Mot de passe</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry />
        <Pressable style={styles.button} disabled={pending} onPress={submit}>
          <Text style={styles.buttonText}>Se connecter</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function GradesScreen({ user, onLogout, onExpired }: {
  user: api.User;
  onLogout: () => void;
  onExpired: (error: api.SessionExpired) => void;
}) {
  const [grades, setGrades] = useState<api.Grade[]>([]);

  useEffect(() => {
    let active = true;
    api.getGrades().then(result => {
      if (active) {
        setGrades(result);
      }
    }).catch(error => {
      if (!active) {
        return;
      }
      if (error instanceof api.SessionExpired) {
        onExpired(error);
      } else {
        Alert.alert('Erreur', 'Les notes sont indisponibles.');
      }
    });
    return () => { active = false; };
  }, [onExpired]);

  const avg = grades.length ? grades.reduce((s, g) => s + g.note, 0) / grades.length : 0;

  return (
    <View style={styles.grades}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{user.name}</Text>
        <Pressable testID="logout" onPress={onLogout}><Text style={styles.headerBtn}>Déconnexion</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, styles.center]}>
          <Text style={styles.label}>Moyenne générale</Text>
          <Text style={styles.avg}>{avg.toFixed(2)} / 20</Text>
        </View>
        {grades.map((g) => (
          <View key={g.module} style={[styles.card, styles.row]}>
            <Text style={styles.module}>{g.module}</Text>
            <Text style={[styles.note, g.note >= 10 ? styles.pass : styles.fail]}>{g.note}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  grades: { flex: 1, backgroundColor: '#F4F6FA' },
  content: { padding: 16 },
  center: { alignItems: 'center' },
  pass: { color: '#1E7B4D' },
  fail: { color: '#B3261E' },
  fill: { flex: 1, backgroundColor: '#0E4D64' },
  login: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  brand: { fontSize: 34, fontWeight: '800', color: '#fff', textAlign: 'center' },
  subtitle: { color: '#CFE3EA', textAlign: 'center', marginBottom: 24, marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10 },
  label: { fontSize: 13, color: '#6B7686', marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#D5DBE5', borderRadius: 8, padding: 10, fontSize: 15, color: '#1B2430' },
  button: { backgroundColor: '#0E4D64', borderRadius: 8, padding: 12, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontWeight: '700' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: '#0E4D64' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  headerBtn: { color: '#fff', fontWeight: '600' },
  avg: { fontSize: 34, fontWeight: '800', color: '#0E4D64' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  module: { fontSize: 16, color: '#1B2430' },
  note: { fontSize: 22, fontWeight: '800' },
});
