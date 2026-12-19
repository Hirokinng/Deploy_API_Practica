const express = require('express');
const fs = require('fs/promises');
const path = require('path');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOMBRE_MAX = 100;
const EMAIL_MAX = 254;
const EDAD_MAX = 150;

// Valida y normaliza el cuerpo de un usuario. Devuelve { error } o { valor }.
function validarUsuario(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'El cuerpo debe ser un objeto JSON.' };
    }
    const { nombre, email, edad, activo } = body;

    if (typeof nombre !== 'string' || nombre.trim() === '' || nombre.trim().length > NOMBRE_MAX) {
        return { error: `nombre es obligatorio (texto de 1 a ${NOMBRE_MAX} caracteres).` };
    }
    if (typeof email !== 'string' || email.trim().length > EMAIL_MAX || !EMAIL_REGEX.test(email.trim())) {
        return { error: 'email debe ser una dirección válida.' };
    }
    if (typeof edad !== 'number' || !Number.isInteger(edad) || edad <= 0 || edad > EDAD_MAX) {
        return { error: `edad debe ser un entero entre 1 y ${EDAD_MAX}.` };
    }
    if (typeof activo !== 'boolean') {
        return { error: 'activo debe ser booleano.' };
    }
    return { valor: { nombre: nombre.trim(), email: email.trim(), edad, activo } };
}

function parseId(valor) {
    return /^\d+$/.test(valor) ? Number(valor) : null;
}

function createApp(archivo = path.join(__dirname, 'usuarios.json')) {
    const app = express();
    app.disable('x-powered-by');

    // Cabeceras de seguridad básicas (equivalente mínimo a helmet).
    app.use((req, res, next) => {
        res.set({
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
            'Cross-Origin-Resource-Policy': 'same-origin'
        });
        next();
    });

    app.use(express.json({ limit: '10kb' }));

    // Cola de escrituras: serializa lecturas-modificaciones-escrituras para evitar condiciones de carrera.
    let cola = Promise.resolve();
    function conBloqueo(tarea) {
        const resultado = cola.then(tarea);
        cola = resultado.catch(() => {});
        return resultado;
    }

    async function leer() {
        return JSON.parse(await fs.readFile(archivo, 'utf-8'));
    }

    async function guardar(usuarios) {
        // Escritura atómica: archivo temporal + rename.
        const tmp = `${archivo}.${process.pid}.tmp`;
        await fs.writeFile(tmp, JSON.stringify(usuarios, null, 2));
        await fs.rename(tmp, archivo);
    }

    const asincrono = (fn) => (req, res, next) => fn(req, res, next).catch(next);

    app.get('/users', asincrono(async (req, res) => {
        res.status(200).json(await conBloqueo(leer));
    }));

    app.get('/users/:id', asincrono(async (req, res) => {
        const id = parseId(req.params.id);
        const usuarios = await conBloqueo(leer);
        const usuario = id === null ? undefined : usuarios.find(u => u.id === id);
        if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
        res.status(200).json(usuario);
    }));

    app.post('/users', asincrono(async (req, res) => {
        const { error, valor } = validarUsuario(req.body);
        if (error) return res.status(400).json({ error: `datos inválidos. ${error}` });

        const nuevo = await conBloqueo(async () => {
            const usuarios = await leer();
            const maxId = usuarios.reduce((m, u) => Math.max(m, u.id), 0);
            const creado = { id: maxId + 1, ...valor };
            usuarios.push(creado);
            await guardar(usuarios);
            return creado;
        });
        res.status(201).json(nuevo);
    }));

    app.put('/users/:id', asincrono(async (req, res) => {
        const id = parseId(req.params.id);
        const { error, valor } = validarUsuario(req.body);
        if (error) return res.status(400).json({ error: `datos inválidos para actualizar. ${error}` });

        const actualizado = await conBloqueo(async () => {
            const usuarios = await leer();
            const index = id === null ? -1 : usuarios.findIndex(u => u.id === id);
            if (index === -1) return null;
            usuarios[index] = { id, ...valor };
            await guardar(usuarios);
            return usuarios[index];
        });
        if (!actualizado) return res.status(404).json({ error: 'usuario no encontrado' });
        res.status(200).json(actualizado);
    }));

    app.delete('/users/:id', asincrono(async (req, res) => {
        const id = parseId(req.params.id);
        const eliminado = await conBloqueo(async () => {
            const usuarios = await leer();
            const index = id === null ? -1 : usuarios.findIndex(u => u.id === id);
            if (index === -1) return false;
            usuarios.splice(index, 1);
            await guardar(usuarios);
            return true;
        });
        if (!eliminado) return res.status(404).json({ error: 'Usuario no encontrado' });
        res.status(200).json({ mensaje: 'Usuario eliminado correctamente' });
    }));

    app.use((req, res) => {
        res.status(404).json({ error: 'Ruta no encontrada' });
    });

    // Manejador de errores sin filtrar detalles internos.
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err.type === 'entity.parse.failed') {
            return res.status(400).json({ error: 'JSON inválido' });
        }
        if (err.type === 'entity.too.large') {
            return res.status(413).json({ error: 'Cuerpo demasiado grande' });
        }
        console.error(err);
        res.status(500).json({ error: 'Error interno del servidor' });
    });

    return app;
}

module.exports = { createApp, validarUsuario };
