import { API_ORIGIN } from './config';
import { clearToken, getToken, removeLegacyData, saveToken } from './session';

export type User = { name: string };
export type Grade = { module: string; note: number };
export class SessionExpired extends Error {
  constructor(readonly cleanupFailed = false) {
    super('Session expirée');
  }
}

async function request(path: string, options: RequestInit = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    return await fetch(API_ORIGIN + '/api' + path, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function readAuthenticated(path: string, token: string) {
  const res = await request(path, { headers: bearer(token) });
  if (res.status === 401) {
    // Une réponse tardive ne doit pas effacer une nouvelle session.
    try {
      if ((await getToken()) === token) {
        await clearToken();
      }
    } catch {
      // Même si le stockage natif échoue, fermer l'écran authentifié.
      throw new SessionExpired(true);
    }
    throw new SessionExpired();
  }
  if (!res.ok) {
    throw new Error('Requête refusée');
  }
  return res.json();
}

export async function login(email: string, password: string): Promise<User> {
  const res = await request('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error('Connexion refusée');
  }
  const { user, token } = await res.json();
  await saveToken(token);
  return { name: user.name };
}

export async function currentUser(): Promise<User | null> {
  await removeLegacyData();
  const token = await getToken();
  if (!token) {
    return null;
  }
  const { user } = await readAuthenticated('/me', token);
  return { name: user.name };
}

export async function logout(): Promise<boolean> {
  try {
    const token = await getToken();
    if (!token) {
      return true;
    }
    const res = await request('/logout', {
      method: 'POST',
      headers: bearer(token),
    });
    return res.ok || res.status === 401;
  } catch {
    return false;
  } finally {
    await clearToken();
  }
}

export async function getGrades(): Promise<Grade[]> {
  const token = await getToken();
  if (!token) {
    throw new SessionExpired();
  }
  const { grades } = await readAuthenticated('/me/grades', token);
  return grades;
}
