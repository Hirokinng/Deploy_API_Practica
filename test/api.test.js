const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../app');

let server, base, archivo;
const semilla = [{ id: 1, nombre: 'Ana', email: 'ana@ejemplo.com', edad: 30, activo: true },
                 { id: 5, nombre: 'Luis', email: 'luis@ejemplo.com', edad: 40, activo: false }];
const valido = { nombre: ' Eva ', email: 'eva@ejemplo.com', edad: 22, activo: true };

before(async () => {
    archivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'api-')), 'usuarios.json');
    fs.writeFileSync(archivo, JSON.stringify(semilla));
    server = createApp(archivo).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const req = (metodo, ruta, cuerpo, raw) => fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: raw ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo))
});

test('GET /users lista usuarios y no expone x-powered-by', async () => {
    const r = await req('GET', '/users');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-powered-by'), null);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal((await r.json()).length, 2);
});

test('GET /users/:id encontrado, inexistente e inválido', async () => {
    assert.equal((await req('GET', '/users/1')).status, 200);
    assert.equal((await req('GET', '/users/99')).status, 404);
    assert.equal((await req('GET', '/users/abc')).status, 404);
});

test('POST valida datos', async () => {
    for (const mal of [{}, { ...valido, email: 'a@b' }, { ...valido, nombre: '   ' },
        { ...valido, edad: '3' }, { ...valido, edad: 1.5 }, { ...valido, activo: 'si' },
        { ...valido, nombre: 'x'.repeat(101) }]) {
        assert.equal((await req('POST', '/users', mal)).status, 400);
    }
    assert.equal((await req('POST', '/users', undefined, '{malo')).status, 400);
});

test('POST rechaza cuerpo enorme con 413', async () => {
    const r = await req('POST', '/users', { ...valido, nombre: 'x'.repeat(20000) });
    assert.equal(r.status, 413);
});

test('POST concurrentes generan ids únicos y JSON íntegro; id = máximo + 1', async () => {
    const rs = await Promise.all(Array.from({ length: 20 }, () => req('POST', '/users', valido)));
    assert.ok(rs.every(r => r.status === 201));
    const ids = (await Promise.all(rs.map(r => r.json()))).map(u => u.id);
    assert.equal(new Set(ids).size, 20);
    assert.equal(Math.min(...ids), 6);
    const enDisco = JSON.parse(fs.readFileSync(archivo, 'utf-8'));
    assert.equal(enDisco.length, 22);
    assert.equal(enDisco.at(-1).nombre, 'Eva'); // recortado
});

test('PUT actualiza y DELETE elimina', async () => {
    const put = await req('PUT', '/users/1', valido);
    assert.equal(put.status, 200);
    assert.equal((await put.json()).id, 1);
    assert.equal((await req('PUT', '/users/999', valido)).status, 404);
    assert.equal((await req('PUT', '/users/1', {})).status, 400);
    assert.equal((await req('DELETE', '/users/5')).status, 200);
    assert.equal((await req('DELETE', '/users/5')).status, 404);
});

test('rutas desconocidas devuelven 404 JSON', async () => {
    const r = await req('GET', '/nada');
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: 'Ruta no encontrada' });
});
