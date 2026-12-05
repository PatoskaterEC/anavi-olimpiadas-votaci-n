# Votación · Olimpiadas ANAVI

## Portal conectado a Supabase

El servidor de Next.js se conecta directamente a PostgreSQL por TLS. El esquema privado `anavi` contiene el catálogo de la edición 2026–2027, jurados, fichas, resultados y sesiones. El acceso al portal se gestiona en la aplicación.

La preparación inicial usa estas variables en `.env.local`, que está excluido de Git:

| Variable | Uso |
| --- | --- |
| `DATABASE_MIGRATION_URL` | Conexión del administrador de PostgreSQL mediante **Session pooler** (5432). Solo se usa al preparar la base. |
| `DATABASE_URL` | Conexión del rol `anavi_app` mediante **Transaction pooler** (6543). Usa el mismo host y sufijo de proyecto y una contraseña aleatoria distinta. Es la única variable necesaria en Vercel. |
| `ADMIN_INITIAL_PASSWORD` | Clave inicial de la cuenta **Administrador** (10–128 caracteres). Solo se usa al preparar la base. |

Codifica los caracteres reservados de la contraseña de PostgreSQL en la URL. Ejecuta `npm install`, `npm run db:setup` y `npm run dev`. La carga inicial es de una sola vez por edición: ejecutar el comando otra vez conserva el panel, las contraseñas existentes y las calificaciones. El rol de la aplicación se crea si no existe; el comando no rota su contraseña.

En el portal, entra como **Administrador** y abre **Jurados** para asignar claves a los cuatro jurados importados o registrar otros. El panel de una jornada queda fijo al guardar su primera ficha o mientras la jornada está bloqueada. Desactivar el acceso no elimina las fichas ni cambia el panel.

El catálogo instala 7 delegaciones por jornada, 5 certámenes y 16 criterios. Egipto y Noruega conservan sus fichas individuales de Desfile y comparten una participación de Show Artístico. La base arranca sin fichas de ejemplo.

## Demo

Sin `DATABASE_URL` se mantiene el modo demo, con datos de ejemplo independientes del portal.
