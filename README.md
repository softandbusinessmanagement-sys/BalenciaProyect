# Balancia

Balancia es una plataforma web para que un estudio contable supervise varias
empresas desde un solo lugar: comprobantes, observaciones, declaraciones,
solicitudes, reportes y trazabilidad de las decisiones del equipo.

La automatización se limita a controles mecánicos y propuestas explicables:
una alerta no determina la deducibilidad de un gasto ni sustituye el criterio
del contador. La aprobación interna tampoco presenta una declaración ante
SUNAT. El documento de inicio del proyecto incluido en el repositorio describe
el alcance funcional previsto.

> **Estado:** beta funcional de extremo a extremo, desplegada como demo en
> **Vercel (interfaz) + Render (API) + Neon (PostgreSQL)**. Incluye autenticación
> con sesiones y CSRF, aislamiento por empresa, importación CSV idempotente con
> huella SHA-256, reglas de validación versionadas, resolución humana de
> observaciones, declaraciones con doble control (*maker-checker*), registro de
> constancia oficial, panel administrativo de empresas/usuarios/asignaciones,
> portal empresarial aislado con exportación CSV, bitácora de auditoría
> filtrable, centro documental de lotes, solicitudes empresa-estudio y asistente
> explicativo con Gemini. La interfaz incluye búsqueda global, navegación por
> URL e historial, y un centro de notificaciones con los pendientes del estudio.
> Consulta [DEPLOY-DEMO.md](./DEPLOY-DEMO.md) para el despliegue gratuito y el
> guion de presentación en vivo.

## Arquitectura

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Interfaz web | React 19, TypeScript y Vite | Aplicación de usuario; Vite en desarrollo o build estático en Vercel |
| API | Java (JDK 21+), Spring Boot 4, Spring Security y Spring Data JPA | Sesiones, autorización, empresas y flujos contables |
| Base de datos | PostgreSQL 17 y Flyway (o H2 en memoria para desarrollo) | Datos persistentes y migraciones incrementales |
| Entorno local | Maven Wrapper + npm | API y frontend en dos procesos; PostgreSQL es opcional |

En desarrollo, la API se sirve en `http://localhost:8080` y Vite en
`http://localhost:5173` (o el siguiente puerto libre), con proxy de `/api` hacia
el backend. En despliegue, Vercel reescribe `/api` hacia la API de Render.

### Estructura del código

```text
frontend/src/
  components/        vistas y piezas de interfaz reutilizables
  hooks/             useHashView, useDebouncedValue
  lib/               formato, períodos y búsqueda
  navigation.tsx     módulos, iconos y etiquetas por rol
  App.tsx            orquestación de sesión, datos y navegación
  api.ts             contrato tipado con la API

backend/src/main/java/com/balancia/gestion/
  api/               controladores y DTOs
  config/            seguridad, semilla demo y entorno
  model/             entidades JPA
  repository/        consultas Spring Data
  security/          autorización por empresa
  service/           reglas de negocio y flujos
  resources/db/      migraciones Flyway V1..V5
```

## Inicio rápido (desarrollo)

Requisitos: JDK 21 o superior (probado con 25), Node.js 24 y npm.

1. Instala las dependencias del frontend (una sola vez):

   ```sh
   cd frontend
   npm ci
   cd ..
   ```

2. Arranca API y frontend juntos:

   ```sh
   ./dev.sh
   ```

   O en dos terminales:

   ```sh
   cd backend && ./mvnw spring-boot:run   # API en http://localhost:8080
   cd frontend && npm run dev             # interfaz en el puerto que muestre Vite
   ```

3. Abre la URL que muestra Vite. En desarrollo se aceptan orígenes
   `http://localhost:[*]` y `http://127.0.0.1:[*]`; si necesitas otro host,
   agrégalo a `BALANCIA_CORS_ALLOWED_ORIGINS`.

Por defecto la API usa H2 en memoria: los datos se reinician al arrancar, ideal
para la demo. Para conservar datos, conecta cualquier PostgreSQL (local, Neon o
Supabase) creando un `.env.local`:

```sh
DATABASE_URL=postgresql://usuario:clave@host:5432/balancia?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://usuario:clave@host:5432/balancia?sslmode=require
```

El backend lee `.env.local` automáticamente y aplica las migraciones con Flyway.
Para crear el primer administrador o activar el modo demo, pasa las variables al
arrancar:

```sh
BALANCIA_BOOTSTRAP_ADMIN_USERNAME=admin \
BALANCIA_BOOTSTRAP_ADMIN_PASSWORD='clave-de-14-o-mas-caracteres' \
./mvnw spring-boot:run
```

Con `BALANCIA_DEMO_MODE=true` y `BALANCIA_DEMO_PASSWORD` (14+ caracteres) se
crean perfiles de demostración (administrador, operadores y cliente) y datos de
ejemplo. No subas `.env` ni `.env.local` al repositorio.

## Módulos disponibles

- **Acceso y alcance:** sesiones de servidor, contraseñas BCrypt, protección
  CSRF, cierre de sesión y roles `ADMIN`, `OPERATOR` y `CLIENT`. Administradores
  ven todas las empresas; operadores solo las asignadas; cada cliente queda
  vinculado a una empresa.
- **Empresas y equipo:** alta de empresas, creación de usuarios, activación o
  desactivación de cuentas y asignación de operadores por empresa.
- **Comprobantes:** importación manual de compras y ventas desde CSV UTF-8 con
  hash de origen, control de duplicados y resultados por fila; búsqueda por
  documento, serie, RUC, empresa, período o estado; historial de lotes.
- **Validación supervisada:** reglas mecánicas con versión, observaciones
  explicadas y resoluciones humanas con motivo y evidencia.
- **Declaraciones:** borradores versionados; el operador prepara y un
  administrador distinto puede aprobar o devolver la versión actual. La
  presentación oficial se registra manualmente con su referencia y evidencia.
- **Solicitudes:** canal trazable entre empresas y estudio; cada consulta y
  respuesta conserva autor, estado y fecha, con auditoría.
- **Documentos:** centro de lotes importados con archivo, SHA-256, operador y
  descarga reconstruida del CSV (la descarga queda auditada).
- **Reportes:** exportación CSV de comprobantes y declaraciones, respetando el
  alcance por empresa y rol.
- **Portal empresarial:** resumen de la empresa, comprobantes, declaraciones
  publicadas, calendario referencial y descarga de reporte.
- **Auditoría:** historial filtrable de accesos, importaciones, resoluciones,
  aprobaciones y cambios con valores anteriores y nuevos.
- **Asistente IA:** consulta orientativa con Gemini sobre comprobantes ya
  validados; nunca aprueba ni excluye por sí solo.

El CSV manual requiere estas columnas (el orden puede variar):

```csv
operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id
COMPRA,2026-12,20123456789,FACTURA,F001,123,2026-12-03,PEN,120.00,21.60,141.60,origen-123
```

Los controles disponibles revisan formato del RUC, período y fecha, coherencia
de importes y moneda. Son ayudas operativas: no confirman aceptación de SUNAT
ni una conclusión tributaria.

## API principal

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/health` | Estado del servicio; no requiere autenticación |
| `GET` | `/api/auth/csrf` | Obtiene token CSRF |
| `POST` | `/api/auth/login` | Inicia sesión con usuario y contraseña |
| `GET` | `/api/auth/me` | Consulta la sesión y las empresas accesibles |
| `POST` | `/api/auth/logout` | Cierra sesión |
| `GET` | `/api/empresas` | Lista las empresas permitidas por el rol |
| `POST` | `/api/empresas/{ruc}/importaciones` | Importa comprobantes CSV |
| `GET` | `/api/importaciones` | Historial de lotes |
| `GET` | `/api/importaciones/{id}/csv` | Descarga reconstruida de un lote (interno) |
| `GET` | `/api/comprobantes` | Consulta comprobantes y resultados |
| `POST` | `/api/comprobantes/{id}/resoluciones` | Registra una resolución humana |
| `POST` | `/api/empresas/{ruc}/declaraciones` | Crea un borrador de declaración |
| `POST` | `/api/declaraciones/{id}/revision` | Envía una versión a revisión |
| `POST` | `/api/declaraciones/{id}/aprobacion` | Aprueba o devuelve la versión actual |
| `POST` | `/api/declaraciones/{id}/presentaciones` | Registra una presentación realizada fuera del sistema |
| `GET` | `/api/solicitudes` | Lista solicitudes del alcance autorizado |
| `POST` | `/api/solicitudes` | Registra una consulta de la empresa |
| `POST` | `/api/solicitudes/{id}/respuesta` | Responde o cierra una solicitud (interno) |
| `GET` | `/api/reportes/comprobantes.csv` | Reporte CSV de comprobantes (interno) |
| `GET` | `/api/reportes/declaraciones.csv` | Reporte CSV de declaraciones (interno) |
| `GET` | `/api/auditoria` | Consulta auditoría; solo administradores |

Las operaciones que modifican datos requieren sesión y token CSRF. Las
solicitudes a empresas fuera del alcance del usuario responden `404`.

## Desarrollo y pruebas

Backend (JDK 21+ y Maven Wrapper):

```sh
cd backend
./mvnw -B -ntp test
```

Frontend (Node.js 24):

```sh
cd frontend
npm ci
npm run build
npm run lint
```

Las pruebas del backend usan H2 en memoria y cubren autenticación, alcance por
empresa, importación, validaciones, declaraciones, portal, solicitudes,
reportes y auditoría. Para validar las migraciones y la integración real con
PostgreSQL puedes usar un PostgreSQL accesible por `DATABASE_URL`.

## Seguridad, límites e integraciones

- No expongas la API ni PostgreSQL directamente a Internet; en producción usa
  los proxies de Vercel/Render y HTTPS.
- No hay integración activa con SUNAT/SIRE ni credenciales externas. La carga
  CSV es un flujo manual, no una sincronización oficial.
- El sistema no presenta declaraciones automáticamente ni decide
  deducibilidad, exclusión tributaria o aceptación oficial.
- Pendientes previstos: almacenamiento documental con cuarentena, calendario
  oficial interno, notificaciones persistentes en servidor y presentación
  automática ante SUNAT.
- El puerto PostgreSQL y el estado de las migraciones pueden diferir entre
  instalaciones. Revisa `.env` y el estado de la base antes de operar sobre
  datos existentes.
