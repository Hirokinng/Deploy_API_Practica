const path = require('path');
const { createApp } = require('./app');

const archivo = process.env.USERS_FILE || path.join(__dirname, 'usuarios.json');
const app = createApp(archivo);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`¡Servidor corriendo en http://localhost:${PORT}! `);
});
