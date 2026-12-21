# Balancia

Balancia es una plataforma web en desarrollo para que un estudio contable
supervise varias empresas desde un solo lugar. Busca centralizar la revisión
de comprobantes, las observaciones, la preparación de declaraciones y la
trazabilidad de las decisiones del equipo.

La automatización se limita a controles mecánicos y propuestas explicables:
una alerta no determina la deducibilidad de un gasto ni sustituye el criterio
del contador. La aprobación interna tampoco presenta una declaración ante
SUNAT. El documento de inicio del proyecto incluido en el repositorio describe
el alcance funcional previsto.

> **Estado:** plataforma lista para **demostración funcional de extremo a extremo**
> con trazabilidad transversal. Incluye autenticación con sesiones y CSRF,
> aislamiento por empresa, importación CSV idempotente con huella SHA-256,
> reglas de validación versionadas, resolución humana de observaciones,
> declaraciones con doble control (*maker-checker*) y registro de constancia
> oficial, panel administrativo de empresas/usuarios/asignaciones, portal
> empresarial aislado para clientes con exportación CSV/Excel, bitácora de
> auditoría filtrable (*antes → después*) y asistente explicativo con Gemini.
> La interfaz incluye un centro de notificaciones con los pendientes del
> estudio y un resumen opcional con Gemini cuando la clave está configurada.
> Consulta [DEPLOY-DEMO.md](./DEPLOY-DEMO.md) para el despliegue gratuito en
> **Neon + Render + Vercel** y el guion de presentación en vivo.

## Arquitectura

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Interfaz web | React, TypeScript y Vite | Aplicación de usuario; Vite en desarrollo o Nginx en el contenedor |
| API | Java (JDK 21+), Spring Boot 4, Spring Security y Spring Data JPA | Sesiones, autorización, empresas y flujos contables |
| Base de datos | PostgreSQL 17 y Flyway (o H2 en memoria para desarrollo) | Datos persistentes y migraciones incrementales |
| Entorno local | Maven Wrapper + npm | API y frontend en dos procesos; PostgreSQL es opcional |

En desarrollo, la API se sirve en `http://localhost:8080` y Vite en
`http://localhost:5173`, con proxy de `/api` hacia el backend.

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
   cd frontend && npm run dev             # interfaz en http://localhost:5173
   ```

3. Abre <http://localhost:5173>. Si usas otro host o puerto, agrégalo a
   `BALANCIA_CORS_ALLOWED_ORIGINS`.

Por defecto la API usa H2 en memoria: los datos se reinician al arrancar, ideal
para la demo. Para conservar datos, conecta cualquier PostgreSQL
(local, Neon o Supabase) creando un `.env.local`:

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

No subas `.env` ni `.env.local` al repositorio.

## Flujos disponibles en el backend

- **Acceso:** sesiones de servidor, contraseñas BCrypt, protección CSRF,
  cierre de sesión y roles `ADMIN`, `OPERATOR` y `CLIENT`.
- **Alcance por empresa:** administradores ven todas las empresas; operadores
  solo las asignadas; cada cuenta de cliente queda vinculada a una empresa.
- **Importación manual:** carga de comprobantes de compra y venta desde CSV
  UTF-8, con hash y datos de origen, control de duplicados y resultados por
  fila.
- **Validación supervisada:** reglas mecánicas con versión, observaciones
  explicadas y resoluciones humanas con motivo y evidencia.
- **Declaraciones:** borradores versionados; el operador prepara y un
  administrador distinto puede aprobar o devolver la versión actual. La
  presentación oficial se registra manualmente con su referencia y evidencia.
- **Auditoría:** historial de las operaciones contables disponibles.

Las rutas de empresa y flujos contables requieren una sesión. El backend
proporciona endpoints para estas operaciones, pero la interfaz actual aún no
las integra de punta a punta. Los contratos y ejemplos de importación están en las pruebas de integración del backend (`backend/src/test`).

El CSV manual requiere estas columnas (el orden puede variar):

```csv
operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id
COMPRA,2026-12,20123456789,FACTURA,F001,123,2026-12-03,PEN,120.00,21.60,141.60,origen-123
```

Los controles disponibles revisan formato del RUC, periodo y fecha, coherencia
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
| `GET` | `/api/comprobantes` | Consulta comprobantes y resultados |
| `POST` | `/api/comprobantes/{id}/resoluciones` | Registra una resolución humana |
| `POST` | `/api/empresas/{ruc}/declaraciones` | Crea un borrador de declaración |
| `POST` | `/api/declaraciones/{id}/revision` | Envía una versión a revisión |
| `POST` | `/api/declaraciones/{id}/aprobacion` | Aprueba o devuelve la versión actual |
| `POST` | `/api/declaraciones/{id}/presentaciones` | Registra una presentación realizada fuera del sistema |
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

Las pruebas del backend usan H2 en memoria. Para validar las migraciones y la
integración real con PostgreSQL puedes usar un PostgreSQL accesible por
`DATABASE_URL`.

## Seguridad, límites e integraciones

- La configuración de Compose es para desarrollo local; no expongas el
  frontend, la API ni PostgreSQL a Internet.
- No hay integración activa con SUNAT/SIRE ni credenciales externas. La carga
  CSV es un flujo manual, no una sincronización oficial.
- El sistema no presenta declaraciones automáticamente ni decide
  deducibilidad, exclusión tributaria o aceptación oficial.
- El almacenamiento documental con cuarentena, gestión de usuarios y
  asignaciones, calendario oficial, notificaciones y portal/publicación para
  clientes aún no están implementados.
- El puerto PostgreSQL y el estado de las migraciones pueden diferir entre instalaciones. Revisa `.env` y el estado de la base antes de operar sobre datos existentes.
