const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createApp, createListener } = require('../src/server');

test('HTTP réservé au développement explicite, configuration TLS complète exigée', () => {
  const app = () => {};
  assert.equal(createListener(app, { NODE_ENV: 'development' }), app);
  for (const config of [{}, { NODE_ENV: 'production' },
    { NODE_ENV: 'development', TLS_CERT_FILE: 'cert.pem' },
    { NODE_ENV: 'development', TLS_KEY_FILE: 'key.pem' }]) {
    assert.throws(() => createListener(app, config), /TLS/);
  }
});

const secret = randomBytes(32).toString('hex');
const password = randomBytes(24).toString('hex');
const env = {
  JWT_SECRET: secret,
  JWT_ISSUER: 'test-issuer',
  JWT_AUDIENCE: 'test-audience',
  ADMIN_EMAIL: 'admin@example.test',
};
let server;
let base;

before(async () => {
  env.ADMIN_PASSWORD_HASH = await bcrypt.hash(password, 12);
  const app = await createApp(env);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});

after(() => {
  if (server) server.close();
});

function request(path, token, body) {
  return fetch(base + '/api/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(body),
  });
}

async function login(email, password) {
  const res = await request('login', null, { email, password });
  assert.equal(res.status, 200);
  const result = await res.json();
  assert.ok(result.token);
  assert.equal('password' in result.user, false);
  return result.token;
}

test('Refus des configurations incomplètes ou faibles', async () => {
  for (const invalid of ['', 'short', '0'.repeat(64)]) {
    await assert.rejects(createApp({ ...env, JWT_SECRET: invalid }), /JWT_SECRET/);
  }
  await assert.rejects(createApp({ ...env, ADMIN_PASSWORD_HASH: '' }), /ADMIN/);
});

test('Validation JSON et authentification', async () => {
  assert.equal((await request('me')).status, 401);
  assert.equal((await request('admin/export')).status, 401);
  for (const body of [{}, { email: [], password }, { email: env.ADMIN_EMAIL, password: 42 }]) {
    assert.equal((await request('login', null, body)).status, 400);
  }
  const invalid = await request('login', null, { email: env.ADMIN_EMAIL, password: 'invalid' });
  assert.equal(invalid.status, 401);
  assert.equal(invalid.headers.get('cache-control'), 'no-store');
  assert.equal(invalid.headers.get('x-powered-by'), null);
  const large = await request('login', null, { value: 'a'.repeat(17000) });
  assert.equal(large.status, 413);
});

test('Notes personnelles, propriété, identifiants invalides et révocation', async () => {
  const token = await login('yassine.idrissi@etu.fstt.lab', 'Etudiant1!');
  const profile = await request('me', token);
  assert.equal(profile.status, 200);
  assert.equal((await profile.json()).user.id, 1);
  const mine = await request('me/grades', token);
  assert.equal(mine.status, 200);
  const legacy = await request('students/1/grades', token);
  assert.equal(legacy.status, 200);
  assert.deepEqual(await legacy.json(), await mine.json());
  for (const id of ['2', '999']) {
    assert.equal((await request('students/' + id + '/grades', token)).status, 403);
  }
  for (const id of ['0', '-1', 'abc', '1.5', '1e0', '01', '9007199254740992']) {
    assert.equal((await request('students/' + id + '/grades', token)).status, 400);
  }
  assert.equal((await request('admin/export', token)).status, 403);
  assert.equal((await request('logout', token, {})).status, 204);
  assert.equal((await request('me', token)).status, 401);
});

test('Export réservé à l’administration, sans données de connexion', async () => {
  const token = await login(env.ADMIN_EMAIL, password);
  const res = await request('admin/export', token);
  assert.equal(res.status, 200);
  const rows = await res.json();
  assert.equal(rows.length, 3);
  assert.ok(rows.every(row => Array.isArray(row.grades) && !('password' in row) && row.email !== env.ADMIN_EMAIL));
  assert.equal((await request('me/grades', token)).status, 403);
});

test('Contrôle strict des propriétés JWT sur une session active', async () => {
  const token = await login(env.ADMIN_EMAIL, password);
  const claims = jwt.verify(token, Buffer.from(secret, 'hex'), {
    algorithms: ['HS256'], audience: env.JWT_AUDIENCE, issuer: env.JWT_ISSUER,
  });
  assert.equal(claims.exp - claims.iat, 900);
  for (const patch of [{ exp: undefined }, { exp: claims.iat - 1 },
    { aud: 'other' }, { iss: 'other' }, { jti: 'inactive' }, { sub: '1' }]) {
    const data = { ...claims, ...patch };
    if (data.exp === undefined) delete data.exp;
    const invalid = jwt.sign(data, Buffer.from(secret, 'hex'), { algorithm: 'HS256' });
    assert.equal((await request('me', invalid)).status, 401);
  }
  const wrongAlgorithm = jwt.sign(claims, Buffer.from(secret, 'hex'), { algorithm: 'HS512' });
  assert.equal((await request('me', wrongAlgorithm)).status, 401);
});

test('Limitation des requêtes de connexion', async () => {
  let status = 0;
  for (let i = 0; i <= 20 && status !== 429; i++) {
    status = (await request('login', null, {})).status;
  }
  assert.equal(status, 429);
});
