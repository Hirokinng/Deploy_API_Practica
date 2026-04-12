const express = require('express');
const fs = require('fs');

const app = express();
app.use(express.json());

app.get('/users', (req, res) => {
    const data = fs.readFileSync('usuarios.json', 'utf-8');

    // convierte el texto
    const usuarios = JSON.parse(data);

    res.status(200).json(usuarios);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`¡Servidor corriendo en http://localhost:${PORT}! `);
});

app.get('/users/:id', (req, res) => {
    const data = fs.readFileSync('usuarios.json', 'utf-8');
    const usuarios = JSON.parse(data);

    // esto extrae el id de la url y lo convierte a número
    const idBuscado = parseInt(req.params.id);

    const usuarioEncontrado = usuarios.find(usuario => usuario.id === idBuscado);

    if (usuarioEncontrado) {
        res.status(200).json(usuarioEncontrado);
    } else {
        res.status(404).json({ error: "Usuario no encontrado" });
    }
});


app.post('/users', (req, res) => {
    const { nombre, email, edad, activo } = req.body;


    if (!nombre || !email || !email.includes('@') || typeof edad !== 'number' || edad <= 0 || typeof activo !== 'boolean') {
        return res.status(400).json({
            error: "datos inválidos. Es obligatorio: Nombre, email válido, edad > 0 "
        });
    }

    const data = fs.readFileSync('usuarios.json', 'utf-8');
    const usuarios = JSON.parse(data);

    // nuevo usuario
    const nuevoUsuario = {
        id: usuarios.length > 0 ? usuarios[usuarios.length - 1].id + 1 : 1,
        nombre,
        email,
        edad,
        activo
    };

    usuarios.push(nuevoUsuario);

    //  json.stringify le da un buen formato
    fs.writeFileSync('usuarios.json', JSON.stringify(usuarios, null, 2));

    res.status(201).json(nuevoUsuario);
});


app.put('/users/:id', (req, res) => {
    // obtiene el id del url
    const idBuscado = parseInt(req.params.id);
    const { nombre, email, edad, activo } = req.body;

    // validacion
    if (!nombre || !email || !email.includes('@') || typeof edad !== 'number' || edad <= 0 || typeof activo !== 'boolean') {
        return res.status(400).json({ error: "datos inválidos para actualizar." });
    }

    const data = fs.readFileSync('usuarios.json', 'utf-8');
    let usuarios = JSON.parse(data);

    const index = usuarios.findIndex(usuario => usuario.id === idBuscado);

    if (index === -1) {
        return res.status(404).json({ error: "usuario no encontrado" });
    }

    // reemplazamos datos
    usuarios[index] = {
        id: idBuscado,
        nombre,
        email,
        edad,
        activo
    };

    //  guardar lista
    fs.writeFileSync('usuarios.json', JSON.stringify(usuarios, null, 2));

    res.status(200).json(usuarios[index]);
});

app.delete('/users/:id', (req, res) => {
    const idBuscado = parseInt(req.params.id);

    const data = fs.readFileSync('usuarios.json', 'utf-8');
    let usuarios = JSON.parse(data);

    const index = usuarios.findIndex(usuario => usuario.id === idBuscado);

    if (index === -1) {
        return res.status(404).json({ error: "Usuario no encontrado" });
    }

    // splice para manipular el arreglo
    usuarios.splice(index, 1);

    //. Guardar lista
    fs.writeFileSync('usuarios.json', JSON.stringify(usuarios, null, 2));

    res.status(200).json({ mensaje: "Usuario eliminado correctamente" });
});

