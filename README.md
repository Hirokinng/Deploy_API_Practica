# Deploy API Práctica

API REST de usuarios hecha con Node.js y Express para practicar despliegue. Los datos se guardan en `usuarios.json`.

## Ejecutar

```bash
npm install
npm start          # http://localhost:3000
npm test           # pruebas con node:test
```

Variables de entorno opcionales: `PORT` (por defecto 3000) y `USERS_FILE` (ruta del JSON de datos).

## Endpoints

| Método | Ruta | Descripción | Respuesta |
|---|---|---|---|
| GET | `/users` | Lista usuarios | 200 |
| GET | `/users/:id` | Un usuario | 200 / 404 |
| POST | `/users` | Crea usuario (id = máximo + 1) | 201 / 400 |
| PUT | `/users/:id` | Reemplaza usuario | 200 / 400 / 404 |
| DELETE | `/users/:id` | Elimina usuario | 200 / 404 |

Cuerpo de usuario:

```json
{ "nombre": "Ana", "email": "ana@ejemplo.com", "edad": 30, "activo": true }
```

Validaciones: `nombre` texto 1–100 caracteres (se recortan espacios), `email` válido (≤254), `edad` entero 1–150, `activo` booleano. Cuerpo máximo 10 kb. Rutas desconocidas devuelven `404` JSON; los errores internos devuelven `500` sin detalles.

```bash
curl -X POST localhost:3000/users -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","email":"ana@ejemplo.com","edad":30,"activo":true}'
```

## Notas de despliegue

- Las escrituras se serializan y se guardan de forma atómica, pero el archivo JSON solo es apto para **una instancia**; para varias réplicas usa una base de datos.
- Muchas plataformas (Render, Railway…) tienen disco efímero: los cambios en `usuarios.json` se pierden al reiniciar.
- Se incluyen cabeceras de seguridad básicas y se oculta `X-Powered-By`.
- Los datos de ejemplo son ficticios.
