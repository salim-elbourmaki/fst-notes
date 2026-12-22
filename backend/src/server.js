// API FST Notes — données fictives et sessions en mémoire.
const { randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const https = require('node:https');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const SESSION_SECONDS = 15 * 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function loadConfig(env) {
  const hex = env.JWT_SECRET || '';
  if (!/^[a-f0-9]{64}$/i.test(hex) || new Set(hex.toLowerCase()).size < 8) {
    throw new Error('JWT_SECRET doit contenir 32 octets aléatoires encodés en hexadécimal.');
  }
  const issuer = env.JWT_ISSUER?.trim();
  const audience = env.JWT_AUDIENCE?.trim();
  if (!issuer || !audience) throw new Error('JWT_ISSUER et JWT_AUDIENCE requis.');
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const hash = env.ADMIN_PASSWORD_HASH;
  if (!email || !EMAIL.test(email) || email.length > 254 ||
      !/^\$2[ab]\$12\$[./A-Za-z0-9]{53}$/.test(hash || '')) {
    throw new Error('ADMIN_EMAIL ou ADMIN_PASSWORD_HASH invalide (bcrypt, coût 12).');
  }
  return {
    key: Buffer.from(hex, 'hex'), issuer, audience,
    admin: { id: 'admin', role: 'admin', email, password: hash },
  };
}

async function createStudents() {
  return [
    { id: 1, email: 'yassine.idrissi@etu.fstt.lab', role: 'student', password: await bcrypt.hash('Etudiant1!', 12), name: 'Yassine Idrissi', cne: 'R130450210' },
    { id: 2, email: 'imane.tazi@etu.fstt.lab', role: 'student', password: await bcrypt.hash('Etudiant2!', 12), name: 'Imane Tazi', cne: 'R130450211' },
    { id: 3, email: 'omar.chraibi@etu.fstt.lab', role: 'student', password: await bcrypt.hash('Etudiant3!', 12), name: 'Omar Chraibi', cne: 'R130450212' },
  ];
}

const grades = {
  1: [{ module: 'Sécurité mobile', note: 12.5 }, { module: 'Big Data', note: 14 }, { module: 'Cloud computing', note: 9.75 }],
  2: [{ module: 'Sécurité mobile', note: 16 }, { module: 'Big Data', note: 15.5 }, { module: 'Cloud computing', note: 13 }],
  3: [{ module: 'Sécurité mobile', note: 8.5 }, { module: 'Big Data', note: 11 }, { module: 'Cloud computing', note: 10.25 }],
};

function publicUser({ id, email, name, cne }) {
  return { id, email, name, cne };
}

async function createApp(env = process.env) {
  const { key, issuer, audience, admin } = loadConfig(env);
  const students = await createStudents();
  if (students.some(student => student.email === admin.email)) {
    throw new Error('ADMIN_EMAIL doit être distinct des comptes étudiants.');
  }
  const users = [...students, admin];
  const sessions = new Map();
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  function auth(req, res, next) {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') || '');
    const deny = () => res.status(401).json({ error: 'Non authentifié' });
    if (!match) return deny();

    let claims;
    try {
      claims = jwt.verify(match[1], key, { algorithms: ['HS256'], issuer, audience });
    } catch {
      return deny();
    }
    const session = sessions.get(claims.jti);
    if (!session || session.subject !== claims.sub ||
        !Number.isSafeInteger(claims.exp) || claims.exp !== session.expiresAt) {
      return deny();
    }
    req.user = users.find(user => String(user.id) === claims.sub);
    if (!req.user) return deny();
    req.sessionId = claims.jti;
    next();
  }

  function requireRole(role) {
    return (req, res, next) => {
      if (req.user.role !== role) return res.status(403).json({ error: 'Accès refusé' });
      next();
    };
  }

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Trop de tentatives. Réessayez plus tard.' },
  });
  app.post('/api/login', loginLimit, express.json({ limit: '16kb' }), async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || email.length > 254 || !EMAIL.test(email.trim()) ||
        typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ error: 'Format des identifiants invalide' });
    }
    const normalized = email.trim().toLowerCase();
    const user = users.find(candidate => candidate.email === normalized);
    // Même coût de comparaison pour une adresse inconnue.
    const valid = await bcrypt.compare(password, user?.password ?? students[0].password);
    if (!user || !valid) return res.status(401).json({ error: 'Identifiants incorrects' });

    const now = Math.floor(Date.now() / 1000);
    for (const [id, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(id);
    }
    const subject = String(user.id);
    const jwtid = randomUUID();
    const token = jwt.sign({ iat: now }, key, {
      algorithm: 'HS256', subject, issuer, audience, jwtid, expiresIn: SESSION_SECONDS,
    });
    sessions.set(jwtid, { subject, expiresAt: now + SESSION_SECONDS });
    res.json({ token, user: publicUser(user) });
  });

  app.post('/api/logout', auth, (req, res) => {
    sessions.delete(req.sessionId);
    res.sendStatus(204);
  });
  app.get('/api/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

  function ownGrades(req, res) {
    res.json({ student: publicUser(req.user), grades: grades[req.user.id] });
  }
  const studentOnly = requireRole('student');
  app.get('/api/me/grades', auth, studentOnly, ownGrades);
  app.get('/api/students/:id/grades', auth, studentOnly, (req, res) => {
    const { id } = req.params;
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      return res.status(400).json({ error: 'Identifiant invalide' });
    }
    if (req.user.id !== Number(id)) return res.status(403).json({ error: 'Accès refusé' });
    ownGrades(req, res);
  });

  function logExport(req, res, next) {
    res.once('finish', () => console.info('admin.export', res.statusCode));
    next();
  }
  app.get('/api/admin/export', logExport, auth, requireRole('admin'), (req, res) => {
    res.json(students.map(user => ({ ...publicUser(user), grades: grades[user.id] })));
  });

  app.use((req, res) => res.status(404).json({ error: 'Ressource introuvable' }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = [400, 413, 415].includes(err.status) ? err.status : 500;
    if (status === 500) console.error('Erreur interne de l’API');
    res.status(status).json({ error: status === 500 ? 'Erreur interne' : 'Requête invalide' });
  });
  return app;
}

function createListener(app, env) {
  const { TLS_CERT_FILE, TLS_KEY_FILE, NODE_ENV } = env;
  if (TLS_CERT_FILE && TLS_KEY_FILE) {
    return https.createServer({
      cert: readFileSync(TLS_CERT_FILE),
      key: readFileSync(TLS_KEY_FILE),
      minVersion: 'TLSv1.2',
    }, app);
  }
  if (TLS_CERT_FILE || TLS_KEY_FILE || NODE_ENV !== 'development') {
    throw new Error('TLS_CERT_FILE et TLS_KEY_FILE requis hors développement HTTP local.');
  }
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createApp().then(app => {
    const listener = createListener(app, process.env);
    const protocol = listener === app ? 'HTTP local' : 'HTTPS';
    listener.listen(port, () => console.info('API FST Notes', protocol, 'port', port));
  }).catch(error => {
    console.error('Démarrage impossible', error.message);
    process.exitCode = 1;
  });
}

module.exports = { createApp, createListener };
