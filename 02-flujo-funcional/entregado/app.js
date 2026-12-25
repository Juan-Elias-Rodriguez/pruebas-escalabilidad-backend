// API REST de ejemplo (datos en memoria) para practicar testing funcional.
// Rutas: registro, login, acción protegida, listado de acciones y baja del usuario.
const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const users = new Map(); // id -> { id, email, passwordHash, salt }
const sessions = new Map(); // token -> userId
const actions = new Map(); // userId -> [ { data, createdAt } ]
let nextId = 1;

const hashPassword = (password, salt) =>
  crypto.scryptSync(password, salt, 32).toString('hex');

// Middleware: exige "Authorization: Bearer <token>"
function requireAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const userId = token && sessions.get(token);
  if (!userId) {
    return res.status(401).json({ error: 'Token ausente o inválido' });
  }
  req.userId = userId;
  next();
}

app.post('/api/register', (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ error: 'email y password son obligatorios' });
  }
  const existe = [...users.values()].some((u) => u.email === email);
  if (existe) {
    return res.status(409).json({ error: 'El email ya está registrado' });
  }
  const salt = crypto.randomBytes(8).toString('hex');
  const user = { id: nextId++, email, salt, passwordHash: hashPassword(password, salt) };
  users.set(user.id, user);
  res.status(201).json({ id: user.id, email: user.email }); // nunca devuelve la contraseña
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = [...users.values()].find((u) => u.email === email);
  if (!user || typeof password !== 'string' || user.passwordHash !== hashPassword(password, user.salt)) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }
  const token = crypto.randomBytes(16).toString('hex');
  sessions.set(token, user.id);
  res.status(200).json({ token });
});

app.post('/api/action', requireAuth, (req, res) => {
  const { data } = req.body || {};
  if (typeof data !== 'string' || !data) {
    return res.status(400).json({ error: 'data es obligatorio' });
  }
  const lista = actions.get(req.userId) || [];
  lista.push({ data, createdAt: new Date().toISOString() });
  actions.set(req.userId, lista);
  res.status(200).json({ success: true });
});

app.get('/api/actions', requireAuth, (req, res) => {
  res.status(200).json(actions.get(req.userId) || []);
});

// Baja del usuario autenticado: se usa para limpiar los datos tras las pruebas.
app.delete('/api/users/me', requireAuth, (req, res) => {
  users.delete(req.userId);
  actions.delete(req.userId);
  for (const [token, id] of sessions) {
    if (id === req.userId) sessions.delete(token);
  }
  res.status(204).end();
});

module.exports = app;
