'use strict';

/*
 * Simulación de pruebas de integración para una API REST (users / products).
 *
 * Un solo archivo con tres partes:
 *   1. Lógica de la API (pura, sin dependencias externas, exportada).
 *   2. Ejecución por stdin (lo que evalúa la plataforma): imprime el estado de cada comando.
 *   3. Suite Mocha + Chai + SuperTest + Sinon (solo corre con: npx mocha solucion.js).
 *
 * Elaborado con ayuda de Claude (IA) y revisado por el estudiante.
 */

// ---------------------------------------------------------------------------
// 1. Lógica de la API
// ---------------------------------------------------------------------------

const STATUS_TEXT = {
  200: '200 OK',
  201: '201 Created',
  400: '400 Bad Request',
  404: '404 Not Found',
  500: '500 Internal Server Error'
};

const RESOURCES = ['users', 'products'];

// "Base de datos" en memoria. Es un objeto inyectable: en los tests se reemplaza por un stub.
function createStore() {
  const data = { users: new Map(), products: new Map() };
  const nextId = { users: 1, products: 1 };
  return {
    list: (r) => Array.from(data[r].values()),
    find: (r, id) => data[r].get(id) || null,
    insert: (r, item) => {
      const saved = { id: nextId[r]++, ...item };
      data[r].set(saved.id, saved);
      return saved;
    },
    update: (r, id, item) => {
      const saved = { ...data[r].get(id), ...item, id };
      data[r].set(id, saved);
      return saved;
    },
    remove: (r, id) => data[r].delete(id)
  };
}

// Devuelve el objeto, o null si el texto no es un JSON de tipo objeto.
function parseBody(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const value = JSON.parse(raw);
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch (e) {
    return null;
  }
}

// Valida los datos de un recurso. `partial` = true para PUT (solo se validan los campos presentes).
function validate(resource, body) {
  if (body === null) return false;
  const hasName = typeof body.name === 'string' && body.name.trim() !== '';
  if (!hasName && body.name !== undefined) return false;
  if (resource === 'users' && !hasName) return false;
  if (resource === 'products') {
    if (!hasName) return false;
    if (body.price !== undefined && (typeof body.price !== 'number' || !(body.price >= 0))) return false;
  }
  return true;
}

// Núcleo de la API: recibe método, ruta y datos crudos; devuelve { status, body }.
function handleRequest(store, method, path, rawData) {
  try {
    const parts = String(path).split('/').filter(Boolean);
    const [resource, idPart, ...extra] = parts;

    if (!RESOURCES.includes(resource) || extra.length > 0) return { status: 404 };

    const verb = String(method).toUpperCase();
    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(verb)) return { status: 400 };

    const hasId = idPart !== undefined;
    const id = hasId && /^[1-9]\d*$/.test(idPart) ? Number(idPart) : null;

    if (verb === 'POST') {
      if (hasId) return { status: 400 };
      const body = parseBody(rawData);
      if (!validate(resource, body)) return { status: 400 };
      return { status: 201, body: store.insert(resource, body) };
    }

    if (verb === 'GET') {
      if (!hasId) return { status: 200, body: store.list(resource) };
      const item = id === null ? null : store.find(resource, id);
      return item ? { status: 200, body: item } : { status: 404 };
    }

    // PUT y DELETE necesitan un recurso concreto
    if (!hasId) return { status: 400 };
    const item = id === null ? null : store.find(resource, id);
    if (!item) return { status: 404 };

    if (verb === 'DELETE') {
      store.remove(resource, id);
      return { status: 200 };
    }

    const body = parseBody(rawData);
    if (!validate(resource, { ...item, ...body }) || body === null) return { status: 400 };
    return { status: 200, body: store.update(resource, id, body) };
  } catch (e) {
    // Falla de una dependencia (por ejemplo, la base de datos)
    return { status: 500 };
  }
}

// Convierte una línea "METHOD ENDPOINT [DATA]" en un resultado de texto.
function processCommand(store, line) {
  const match = String(line).trim().match(/^(\S+)\s+(\S+)(?:\s+([\s\S]*))?$/);
  if (!match) return STATUS_TEXT[400];
  const [, method, path, data] = match;
  return STATUS_TEXT[handleRequest(store, method, path, data).status];
}

// Procesa todos los comandos con una base de datos nueva y devuelve las líneas de salida.
function runTests(commands, store = createStore()) {
  return commands.map((cmd) => processCommand(store, cmd));
}

module.exports = { createStore, parseBody, validate, handleRequest, processCommand, runTests, STATUS_TEXT };

// ---------------------------------------------------------------------------
// 2. Ejecución por stdin (solo fuera de Mocha)
// ---------------------------------------------------------------------------

if (typeof describe !== 'function') {
  process.stdin.setEncoding('utf-8');
  let inputData = '';
  process.stdin.on('data', (chunk) => (inputData += chunk));
  process.stdin.on('end', () => {
    const lines = inputData.replace(/\r/g, '').trim().split('\n');
    const N = parseInt(lines[0], 10) || 0;
    const commands = lines.slice(1, N + 1);
    runTests(commands).forEach((line) => console.log(line));
  });
}

// ---------------------------------------------------------------------------
// 3. Suite de pruebas (solo bajo Mocha)
// ---------------------------------------------------------------------------

if (typeof describe === 'function') {
  const { expect } = require('chai');
  const sinon = require('sinon');
  const request = require('supertest');
  const express = require('express');

  // App Express fina: delega todo en handleRequest, así los tests HTTP y los de stdin comparten lógica.
  const buildApp = (store) => {
    const app = express();
    app.use(express.text({ type: '*/*' }));
    app.use((req, res) => {
      const { status, body } = handleRequest(store, req.method, req.path, req.body);
      res.status(status).json(body === undefined ? {} : body);
    });
    return app;
  };

  // Versión mejorada tras la devolución del Ticher (94 %): prueba HTTP del 500, hooks sin
  // redundancia, casos de borde nuevos (PUT inexistente, price no numérico) y un mock de Sinon.
  describe('Integración HTTP con SuperTest', () => {
    let store;
    let app;

    // Aislamiento: cada test arranca con una base de datos y una app nuevas
    beforeEach(() => {
      store = createStore();
      app = buildApp(store);
    });

    afterEach(() => {
      sinon.restore();
    });

    it('POST /users crea un usuario y devuelve 201 con id', async () => {
      const res = await request(app).post('/users').send('{"name":"Ana"}');
      expect(res.status).to.equal(201);
      expect(res.body).to.include({ id: 1, name: 'Ana' });
    });

    it('GET /users/:id devuelve el usuario creado', async () => {
      await request(app).post('/users').send('{"name":"Ana"}');
      const res = await request(app).get('/users/1');
      expect(res.status).to.equal(200);
      expect(res.body.name).to.equal('Ana');
    });

    it('GET /users/:id inexistente devuelve 404', async () => {
      const res = await request(app).get('/users/99');
      expect(res.status).to.equal(404);
    });

    it('POST /users sin name o con JSON roto devuelve 400 y no guarda nada', async () => {
      const sinName = await request(app).post('/users').send('{"edad":3}');
      const roto = await request(app).post('/users').send('{name:');
      expect(sinName.status).to.equal(400);
      expect(roto.status).to.equal(400);
      expect(store.list('users')).to.have.lengthOf(0);
    });

    it('DELETE /users/:id elimina y luego el recurso da 404', async () => {
      await request(app).post('/users').send('{"name":"Ana"}');
      expect((await request(app).delete('/users/1')).status).to.equal(200);
      expect((await request(app).get('/users/1')).status).to.equal(404);
      expect((await request(app).delete('/users/1')).status).to.equal(404);
    });

    it('PUT /products/:id actualiza y valida el precio', async () => {
      await request(app).post('/products').send('{"name":"Mate","price":10}');
      const ok = await request(app).put('/products/1').send('{"price":15}');
      const mal = await request(app).put('/products/1').send('{"price":-1}');
      expect(ok.status).to.equal(200);
      expect(ok.body.price).to.equal(15);
      expect(mal.status).to.equal(400);
    });

    it('PUT sobre un id inexistente devuelve 404 y no crea el recurso', async () => {
      const res = await request(app).put('/products/42').send('{"price":5}');
      expect(res.status).to.equal(404);
      expect(store.list('products')).to.have.lengthOf(0);
    });

    it('POST /products con price no numérico devuelve 400 y no guarda nada', async () => {
      for (const price of ['"diez"', 'null', '[]', '-5']) {
        const res = await request(app).post('/products').send(`{"name":"Mate","price":${price}}`);
        expect(res.status, `price ${price}`).to.equal(400);
      }
      expect(store.list('products')).to.have.lengthOf(0);
    });

    it('si la base falla, la app responde 500 por HTTP y sigue funcionando', async () => {
      const insert = sinon.stub(store, 'insert').throws(new Error('DB caída'));
      const fallo = await request(app).post('/users').send('{"name":"Ana"}');
      expect(fallo.status).to.equal(500);
      expect(insert.calledOnce).to.equal(true);

      insert.restore(); // la base "se recupera": la misma app vuelve a responder bien
      const ok = await request(app).post('/users').send('{"name":"Ana"}');
      expect(ok.status).to.equal(201);
    });

    it('ruta desconocida devuelve 404 y método desconocido 400', async () => {
      expect((await request(app).get('/orders')).status).to.equal(404);
      expect((await request(app).patch('/users/1')).status).to.equal(400);
    });
  });

  describe('Mocks y stubs para aislar la base de datos', () => {
    afterEach(() => sinon.restore());

    it('un stub de find evita tocar la base real', () => {
      const store = createStore();
      const find = sinon.stub(store, 'find').returns({ id: 7, name: 'Falso' });
      const res = handleRequest(store, 'GET', '/users/7');
      expect(res.status).to.equal(200);
      expect(res.body.name).to.equal('Falso');
      expect(find.calledOnceWithExactly('users', 7)).to.equal(true);
    });

    it('si la base falla, la API responde 500 y no se cae', () => {
      const store = createStore();
      sinon.stub(store, 'insert').throws(new Error('DB caída'));
      const res = handleRequest(store, 'POST', '/users', '{"name":"Ana"}');
      expect(res.status).to.equal(500);
    });

    it('un mock de Sinon verifica la interacción exacta con la base', () => {
      const store = createStore();
      const mock = sinon.mock(store);
      mock.expects('insert').once().withExactArgs('users', { name: 'Ana' }).returns({ id: 1, name: 'Ana' });

      const res = handleRequest(store, 'POST', '/users', '{"name":"Ana"}');

      expect(res.status).to.equal(201);
      mock.verify(); // falla si insert no se llamó exactamente una vez con esos argumentos
    });

    it('un dato inválido no llega a la base (mock con spy)', () => {
      const store = createStore();
      const insert = sinon.spy(store, 'insert');
      handleRequest(store, 'POST', '/users', '{}');
      expect(insert.called).to.equal(false);
    });
  });

  describe('runTests / processCommand (salida por stdin)', () => {
    it('reproduce el ejemplo del enunciado', () => {
      const out = runTests(['POST /users {"name":"Ana"}', 'GET /users/1']);
      expect(out).to.deep.equal(['201 Created', '200 OK']);
    });

    it('reproduce el segundo ejemplo del enunciado', () => {
      const out = runTests(['POST /users {"name":"Juan"}', 'GET /users/1', 'DELETE /users/1']);
      expect(out).to.deep.equal(['201 Created', '200 OK', '200 OK']);
    });

    it('cubre los cuatro estados', () => {
      const out = runTests([
        'POST /users {"name":"Ana"}',
        'GET /users/2',
        'POST /users {"name":""}',
        'GET /users'
      ]);
      expect(out).to.deep.equal(['201 Created', '404 Not Found', '400 Bad Request', '200 OK']);
    });

    it('una línea mal formada da 400', () => {
      expect(runTests(['HOLA'])).to.deep.equal(['400 Bad Request']);
    });

    it('cada llamada a runTests usa una base nueva', () => {
      runTests(['POST /users {"name":"Ana"}']);
      expect(runTests(['GET /users/1'])).to.deep.equal(['404 Not Found']);
    });
  });
}
