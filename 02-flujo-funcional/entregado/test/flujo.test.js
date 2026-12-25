const request = require('supertest');
const { expect } = require('chai');
const app = require('../app');

describe('Flujo funcional: registro → login → acción protegida', function () {
  const credenciales = { email: 'ana.qa@example.com', password: 'Clave#2026' };
  let userId;
  let token;

  // Limpieza de respaldo: se ejecuta siempre al final, aunque algún test haya
  // fallado. Si el test 8 ya borró al usuario, "token" es null y no hace nada.
  after(async function () {
    if (token) {
      await request(app).delete('/api/users/me').set('Authorization', `Bearer ${token}`);
    }
  });

  it('1. registra un nuevo usuario con datos válidos', async function () {
    const res = await request(app).post('/api/register').send(credenciales);

    expect(res.status).to.equal(201);
    expect(res.body).to.have.property('id').that.is.a('number');
    expect(res.body).to.have.property('email', credenciales.email);
    // Estado intermedio: la respuesta no debe exponer la contraseña
    expect(res.body).to.not.have.property('password');
    expect(res.body).to.not.have.property('passwordHash');
    userId = res.body.id;
  });

  it('2. rechaza registrar dos veces el mismo email (estado intermedio consistente)', async function () {
    const res = await request(app).post('/api/register').send(credenciales);

    expect(res.status).to.equal(409);
    expect(res.body).to.have.property('error').that.is.a('string');
  });

  it('3. rechaza el login con una contraseña incorrecta', async function () {
    const res = await request(app)
      .post('/api/login')
      .send({ email: credenciales.email, password: 'incorrecta' });

    expect(res.status).to.equal(401);
    expect(res.body).to.not.have.property('token');
  });

  it('4. inicia sesión con las credenciales registradas', async function () {
    const res = await request(app).post('/api/login').send(credenciales);

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('token').that.is.a('string').with.length.above(10);
    token = res.body.token;
  });

  it('5. rechaza la acción protegida sin token', async function () {
    const res = await request(app).post('/api/action').send({ data: 'valor' });

    expect(res.status).to.equal(401);
  });

  it('6. permite la acción protegida con el token del login', async function () {
    const res = await request(app)
      .post('/api/action')
      .set('Authorization', `Bearer ${token}`)
      .send({ data: 'valor' });

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('success', true);
  });

  it('7. la acción modificó el estado esperado: queda registrada para el usuario', async function () {
    const res = await request(app)
      .get('/api/actions')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).to.equal(200);
    expect(res.body).to.be.an('array').with.lengthOf(1);
    expect(res.body[0]).to.have.property('data', 'valor');
  });

  it('8. tras la limpieza, el usuario de prueba ya no existe', async function () {
    // Se limpia aquí mismo para poder comprobar el resultado de la baja.
    const baja = await request(app)
      .delete('/api/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(baja.status).to.equal(204);

    const reintento = await request(app).post('/api/login').send(credenciales);
    expect(reintento.status, 'el login debería fallar tras la baja').to.equal(401);

    const conTokenViejo = await request(app)
      .get('/api/actions')
      .set('Authorization', `Bearer ${token}`);
    expect(conTokenViejo.status, 'el token viejo debería quedar invalidado').to.equal(401);

    token = null; // el hook "after" ya no necesita limpiar nada
    expect(userId).to.be.a('number');
  });
});
