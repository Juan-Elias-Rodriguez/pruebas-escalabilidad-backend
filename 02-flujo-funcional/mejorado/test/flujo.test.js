// Versión mejorada tras la devolución del Ticher (96 %):
//  - cada escenario crea su propio usuario (no depende del orden de los tests);
//  - helpers pequeños para registrar, iniciar sesión y autenticar;
//  - casos de entrada inválida que verifican que no se crea ningún dato;
//  - el flujo encadenado completo se conserva como un único escenario.
const request = require('supertest');
const { expect } = require('chai');
const app = require('../app');

// ---------- Helpers ----------
let contador = 0;
const nuevasCredenciales = () => ({
  email: `usuario${++contador}.${Date.now()}@example.com`,
  password: 'Clave#2026'
});
const registrar = (credenciales) => request(app).post('/api/register').send(credenciales);
const iniciarSesion = (credenciales) => request(app).post('/api/login').send(credenciales);
const autenticado = (token) => ({ Authorization: `Bearer ${token}` });

// Crea un usuario nuevo y devuelve sus credenciales con un token de sesión.
async function crearUsuarioConSesion() {
  const credenciales = nuevasCredenciales();
  expect((await registrar(credenciales)).status).to.equal(201);
  const login = await iniciarSesion(credenciales);
  expect(login.status).to.equal(200);
  return { ...credenciales, token: login.body.token };
}

describe('Testing funcional: registro → login → acción protegida (versión mejorada)', function () {
  // Limpieza: todo usuario creado en un test se da de baja al terminar ese test.
  const sesionesAbiertas = [];
  const crearUsuario = async () => {
    const usuario = await crearUsuarioConSesion();
    sesionesAbiertas.push(usuario.token);
    return usuario;
  };
  afterEach(async function () {
    while (sesionesAbiertas.length) {
      const token = sesionesAbiertas.pop();
      // Si el test ya dio de baja al usuario, esto devuelve 401 y no pasa nada.
      await request(app).delete('/api/users/me').set(autenticado(token));
    }
  });

  describe('Flujo completo encadenado', function () {
    it('registro, login, acción protegida, consulta y baja en un solo escenario', async function () {
      const credenciales = nuevasCredenciales();

      const registro = await registrar(credenciales);
      expect(registro.status).to.equal(201);
      expect(registro.body).to.have.property('id').that.is.a('number');
      expect(registro.body).to.not.have.property('password');

      const login = await iniciarSesion(credenciales);
      expect(login.status).to.equal(200);
      const token = login.body.token;
      expect(token).to.be.a('string').with.length.above(10);
      sesionesAbiertas.push(token);

      const accion = await request(app).post('/api/action').set(autenticado(token)).send({ data: 'valor' });
      expect(accion.status).to.equal(200);
      expect(accion.body).to.have.property('success', true);

      const lista = await request(app).get('/api/actions').set(autenticado(token));
      expect(lista.body).to.be.an('array').with.lengthOf(1);
      expect(lista.body[0]).to.have.property('data', 'valor');

      const baja = await request(app).delete('/api/users/me').set(autenticado(token));
      expect(baja.status).to.equal(204);
      expect((await iniciarSesion(credenciales)).status, 'el login debería fallar tras la baja').to.equal(401);
      expect(
        (await request(app).get('/api/actions').set(autenticado(token))).status,
        'el token viejo debería quedar invalidado'
      ).to.equal(401);
    });
  });

  describe('Escenarios independientes', function () {
    it('registra un usuario válido sin exponer la contraseña', async function () {
      const credenciales = nuevasCredenciales();
      const res = await registrar(credenciales);
      expect(res.status).to.equal(201);
      expect(res.body).to.have.property('email', credenciales.email);
      expect(res.body).to.not.have.any.keys('password', 'passwordHash');
      // Se deja listo para que afterEach lo limpie
      sesionesAbiertas.push((await iniciarSesion(credenciales)).body.token);
    });

    it('rechaza registrar dos veces el mismo email', async function () {
      const usuario = await crearUsuario();
      const res = await registrar({ email: usuario.email, password: usuario.password });
      expect(res.status).to.equal(409);
      expect(res.body).to.have.property('error').that.is.a('string');
    });

    it('rechaza el login con una contraseña incorrecta', async function () {
      const usuario = await crearUsuario();
      const res = await iniciarSesion({ email: usuario.email, password: 'incorrecta' });
      expect(res.status).to.equal(401);
      expect(res.body).to.not.have.property('token');
    });

    it('rechaza la acción protegida sin token y con un token inventado', async function () {
      expect((await request(app).post('/api/action').send({ data: 'valor' })).status).to.equal(401);
      const falso = await request(app).post('/api/action').set(autenticado('token-inventado')).send({ data: 'valor' });
      expect(falso.status).to.equal(401);
    });

    it('la acción queda registrada solo para el usuario que la hizo', async function () {
      const ana = await crearUsuario();
      const beto = await crearUsuario();
      await request(app).post('/api/action').set(autenticado(ana.token)).send({ data: 'de ana' });

      const deAna = await request(app).get('/api/actions').set(autenticado(ana.token));
      const deBeto = await request(app).get('/api/actions').set(autenticado(beto.token));
      expect(deAna.body).to.have.lengthOf(1);
      expect(deAna.body[0]).to.have.property('data', 'de ana');
      expect(deBeto.body).to.be.an('array').that.is.empty;
    });

    it('tras la baja, ni el login ni el token viejo sirven', async function () {
      const usuario = await crearUsuario();
      const baja = await request(app).delete('/api/users/me').set(autenticado(usuario.token));
      expect(baja.status).to.equal(204);
      expect((await iniciarSesion(usuario)).status).to.equal(401);
      expect((await request(app).get('/api/actions').set(autenticado(usuario.token))).status).to.equal(401);
    });
  });

  describe('Entradas inválidas (no deben crear datos)', function () {
    it('registro sin email: 400 y no se puede iniciar sesión', async function () {
      const res = await registrar({ password: 'Clave#2026' });
      expect(res.status).to.equal(400);
      expect(res.body).to.have.property('error');
      expect((await iniciarSesion({ password: 'Clave#2026' })).status).to.equal(401);
    });

    it('registro sin password: 400 y el email queda libre', async function () {
      const credenciales = nuevasCredenciales();
      const res = await registrar({ email: credenciales.email });
      expect(res.status).to.equal(400);
      // Prueba de que no se creó nada: el mismo email ahora se puede registrar bien
      const reintento = await registrar(credenciales);
      expect(reintento.status).to.equal(201);
      sesionesAbiertas.push((await iniciarSesion(credenciales)).body.token);
    });

    it('registro con campos vacíos o de tipo incorrecto: 400', async function () {
      for (const cuerpo of [{}, { email: '', password: '' }, { email: 123, password: 456 }]) {
        const res = await registrar(cuerpo);
        expect(res.status, JSON.stringify(cuerpo)).to.equal(400);
      }
    });

    it('acción sin data: 400 y no se guarda nada', async function () {
      const usuario = await crearUsuario();
      const res = await request(app).post('/api/action').set(autenticado(usuario.token)).send({});
      expect(res.status).to.equal(400);
      const lista = await request(app).get('/api/actions').set(autenticado(usuario.token));
      expect(lista.body).to.be.an('array').that.is.empty;
    });
  });
});
