# Guía de Despliegue Gratuito (Opción 2: Neon + Render + Vercel) y Guion de Demo

> **Entorno de demostración ya desplegado y activo:**
> - **Aplicación Web (Vercel):** `https://balancia-demo-black.vercel.app`
> - **API Backend Docker (Render):** `https://balancia-contable-api.onrender.com/api/health`
> - **Base de datos (Neon Lakebase Postgres):** Proyecto `Balencia-DEMO` (`old-bread-42996424`, rama `production`, `DATABASE_URL` pooled + `DATABASE_URL_UNPOOLED` directa para Flyway).

Esta guía describe cómo está publicado **Balancia** en Internet de forma **100% gratuita (\$0)** usando el repositorio conectado a GitHub, y cómo conducir una presentación en vivo mostrando todos los roles y la trazabilidad completa.

---

## 1. ¿Qué Cuentas y Credenciales Necesitas Tener a Mano?

Solo necesitas iniciar sesión con tu cuenta de **GitHub** (`softandbusinessmanagement-sys`) en tres servicios gratuitos y opcionalmente en Google AI Studio:

| Servicio | Para qué sirve | Qué valor obtendrás / definirás |
|---|---|---|
| **1. Neon (`https://neon.tech`)** | PostgreSQL 17 gratuito en la nube (0.5 GB) | `POSTGRES_JDBC_URL`, `POSTGRES_USER` y `POSTGRES_PASSWORD` |
| **2. Render (`https://render.com`)** | Ejecuta el contenedor Docker del Backend Spring Boot | URL del servicio (por defecto `https://balancia-contable-api.onrender.com`) |
| **3. Vercel (`https://vercel.com`)** | Publica el Frontend React y enruta `/api/*` al Backend (mismo origen) | URL pública final del demo (`https://tu-proyecto.vercel.app`) |
| **4. Google AI Studio** *(Opcional)* | Habilita respuestas en vivo del Asistente Contable IA | `GEMINI_API_KEY` |
| **5. Tu clave de Demo** | Contraseña única (>= 14 caracteres) para los 4 perfiles semilla | `BALANCIA_DEMO_PASSWORD` (ej. `BalanciaEstudio#2026`) |

---

## 2. Paso a Paso del Despliegue (20 minutos)

### Paso 1: Crear la Base de Datos en Neon.tech
1. Entra a **Neon**, crea un proyecto llamado `balancia-demo` (PostgreSQL 17).
2. En el panel **Connection Details**, selecciona el formato de conexión o copia los datos:
   - Host: `ep-xxxx-pooler.us-east-2.aws.neon.tech`
   - Database: `neondb`
   - User: tu usuario generado por Neon
   - Password: la contraseña generada por Neon
3. Arma tu cadena JDBC agregando `jdbc:` al inicio y `?sslmode=require` al final:
   ```text
   jdbc:postgresql://ep-xxxx-pooler.us-east-2.aws.neon.tech:5432/neondb?sslmode=require
   ```
   *(No necesitas correr scripts SQL manuales: Flyway creará automáticamente las 14 tablas en el primer arranque).*

### Paso 2: Desplegar el Backend en Render (usando `render.yaml`)
1. Entra a **Render** → **New +** → **Blueprint** (o **Web Service** conectado al repositorio `BalenciaProyect`).
2. Si eliges **Blueprint**, Render leerá automáticamente `render.yaml` en la raíz del repositorio con nombre `balancia-contable-api`, plan `free` y optimización de memoria JVM (`-XX:MaxRAMPercentage=70.0`).
3. Completa las variables secretas solicitadas:
   - `POSTGRES_JDBC_URL`: la URL JDBC de Neon del Paso 1.
   - `POSTGRES_USER`: el usuario de Neon.
   - `POSTGRES_PASSWORD`: la contraseña de Neon.
   - `BALANCIA_DEMO_PASSWORD`: elige una clave de **mínimo 14 caracteres** (por ejemplo `BalanciaEstudio#2026`). Esta misma clave servirá para los 4 usuarios de demostración.
   - `GEMINI_API_KEY`: *(opcional)* tu clave de Google AI Studio.
4. Espera a que el despliegue pase a estado **Live** y verifica en el navegador:
   ```text
   https://balancia-contable-api.onrender.com/api/health
   ```
   Debe responder `{"service":"gestion-contable","status":"UP"}`.

> **Nota importante sobre el nombre en Render:** `frontend/vercel.json` apunta por defecto a `https://balancia-contable-api.onrender.com/api/:path*`. Si Render te asigna un subdominio distinto (por ejemplo `balancia-contable-api-xyz.onrender.com`), reemplaza ese dominio en `frontend/vercel.json` y haz commit/push antes del Paso 3.

### Paso 3: Desplegar el Frontend en Vercel
1. Entra a **Vercel** → **Add New…** → **Project** e importa `BalenciaProyect` desde GitHub.
2. En **Root Directory**, haz clic en **Edit** y selecciona la carpeta **`frontend`**.
3. Framework Preset se detectará como **Vite**. No necesitas variables de entorno en Vercel porque `frontend/vercel.json` redirige `/api/*` de forma transparente a Render bajo el mismo dominio `.vercel.app` (evitando bloqueos de cookies `JSESSIONID` y `XSRF-TOKEN` en navegadores modernos).
4. Haz clic en **Deploy**. En ~30 segundos tendrás tu enlace público listo (ej. `https://balancia-proyect.vercel.app`).

---

## 3. Consejo Clave el Día de la Presentación

El plan gratuito de Render suspende el contenedor tras **15 minutos de inactividad** (tarda ~40 segundos en despertar la primera vez).
- **2 minutos antes de empezar tu exposición**, abre `https://tu-proyecto.vercel.app` en una pestaña para despertar el backend. Durante toda tu presentación responderá de forma inmediata.

---

## 4. Guion Sugerido de Demostración en Vivo (5 a 7 minutos)

Al abrir la pantalla de inicio de sesión con `BALANCIA_DEMO_MODE=true`, verás a la derecha el panel **Perfiles listos para probar**. Todos usan la contraseña que definiste en `BALANCIA_DEMO_PASSWORD`:

1. **Acto 1 — Operación Contable y Trazabilidad de Comprobantes (`operador.demo`)**:
   - Haz clic en `operador.demo` e inicia sesión. Muestra que solo ve sus 2 empresas asignadas (*Comercial Andes SAC* y *Servicios del Norte EIRL*), ocultando las demás.
   - Entra a **Comprobantes**: haz clic en **Descargar CSV de prueba** e impórtalo en vivo con **Importar lote CSV**. Abre **Historial de lotes** para mostrar el hash `SHA-256` del archivo y el control anti-duplicados (si subes el mismo archivo otra vez, marca `duplicados omitidos`).
   - Selecciona la factura observada `F002-001190` en la tabla: en el inspector derecho muestra la **fila CSV cruda**, el `SHA-256`, la regla versionada `AMOUNTS_CONSISTENT v1` y registra en vivo una resolución `JUSTIFICADO` con sustento profesional.
   - Entra a **Declaraciones**: muestra que el expediente de Diciembre de *Comercial Andes SAC* ya va en **versión v2** (conservando la v1 y la observación previa sin sobrescribirlas) y está en `PENDIENTE_APROBACION`.

2. **Acto 2 — Supervisión, Doble Control, IA y Auditoría (`admin.demo`)**:
   - Cierra sesión e ingresa con `admin.demo`.
   - En **Declaraciones**, selecciona la declaración `PENDIENTE_APROBACION` de *Comercial Andes SAC*, **apruébala internamente** (`APROBAR`) y acto seguido **registra la constancia oficial de presentación SUNAT** (`SUNAT-ORD-20261218-99102`).
   - Entra a **Gestión del estudio**: registra una empresa nueva o asigna *Inversiones Mirador Perú SAC* a un operador en un clic.
   - Entra a **Auditoría y trazabilidad**: filtra por entidad `DECLARACION`, `ASIGNACION` o `SEGURIDAD` y muestra la columna **Antes → Después** (`beforeValues` → `afterValues`) con sello de tiempo y usuario responsable.
   - *(Opcional si configuraste `GEMINI_API_KEY`)* Entra a **Asistente IA**, usa uno de los botones de consulta sugerida y muestra cómo explica las observaciones advirtiendo que el criterio final es del contador.

3. **Acto 3 — Portal Empresarial Aislado (`cliente.andes`)**:
   - Cierra sesión e ingresa con `cliente.andes`.
   - Muestra cómo el cliente ve únicamente **Comercial Andes SAC**, su cronograma según el último dígito del RUC (`9`), la declaración recién presentada con su número de orden SUNAT (sin ver borradores internos ni notas privadas) y descarga en vivo el **Reporte CSV para Excel** (cuya descarga también queda registrada en la auditoría del administrador).
