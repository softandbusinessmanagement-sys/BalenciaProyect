# Stack Docker (opcional)

> El flujo recomendado para desarrollar es **sin Docker**: `./dev.sh` desde la
> raíz del proyecto (ver [README](./README.md)). Este documento describe la
> variante completa con PostgreSQL persistente, útil para validar migraciones.

This project can run locally as a Docker Compose stack: React/Vite served by
Nginx, the Spring Boot API, and PostgreSQL. PostgreSQL data is kept in a named
Docker volume. No Azure resources are created.

## Prerequisites and first startup

Install Docker Engine/Desktop with the Docker Compose v2 plugin, and ensure the
Docker daemon is running. From the project root:

```sh
cp .env.example .env
```

Edit `.env` and replace `POSTGRES_PASSWORD` with a unique, strong password
before starting. For example, generate one locally with
`python3 -c 'import secrets; print(secrets.token_urlsafe(32))'` and paste it
into `.env`. Keep `.env` private; it is excluded by the root `.gitignore`.
No application credentials are included in this repository.

Build and start all services:

```sh
docker compose up --build -d
docker compose ps
```

Open the frontend at <http://localhost:5173>. The backend health endpoint is
available through the frontend's `/api` proxy at
<http://localhost:5173/api/health>. Company data and all other application API
routes require an authenticated session.

## Application sign-in

The backend has no built-in/default credentials. To create the first local
administrator, provide both `BALANCIA_BOOTSTRAP_ADMIN_USERNAME` and
`BALANCIA_BOOTSTRAP_ADMIN_PASSWORD` to Docker Compose using the shell
environment or private `.env` file, then recreate the backend. The bootstrap
password must contain at least 14 characters. For example, generate a unique
value locally with `python3 -c 'import secrets; print(secrets.token_urlsafe(24))'`.
Do not paste credentials into source files, command history, screenshots, or
support logs. The backend stores only a BCrypt password hash. Bootstrap is
idempotent: if that username is already an enabled administrator, its password
is not changed; a conflicting or disabled account causes startup to fail
closed. Remove bootstrap variables from the runtime environment after the
initial account has been created.

The API uses server-side sessions and CSRF protection. A browser client first
requests `GET /api/auth/csrf`, sends the returned token using the named header
and cookie on `POST /api/auth/login`, and then can read the session using
`GET /api/auth/me`. Login expects URL-encoded `username` and `password` fields.
Fetch a fresh CSRF token after login before a later state-changing request;
logout is `POST /api/auth/logout` and also requires a CSRF token.

The initial authorization boundary is deliberately conservative:

- Administrators can list all companies.
- Operators can see only company RUCs present in their assignment records.
- Client accounts have one database-enforced company link and receive only
  their own RUC, name, and regime from the company endpoints.
- A request for an unassigned company returns `404`, avoiding a company
  existence oracle. Comprobantes and declarations are now persisted and
  company-scoped; the dashboard is derived from stored company/workflow rows
  and remains administrator-only.
- Health remains public and exposes only service status. Unknown routes are
  denied by default.

Role and assignment management screens/API are not part of this security
increment; accounts and operator assignments must be provisioned through a
controlled administrative process until those workflows are implemented.

## PostgreSQL / DBeaver

PostgreSQL is published on host port `5432`, bound to `127.0.0.1` by default.
Create a DBeaver PostgreSQL connection using:

| Setting | Value |
|---|---|
| Host | `127.0.0.1` |
| Port | Value of `POSTGRES_PORT` in `.env` (default `5432`) |
| Database | Value of `POSTGRES_DB` in `.env` |
| Username | Value of `POSTGRES_USER` in `.env` |
| Password | Value of `POSTGRES_PASSWORD` in `.env` |

These are local credentials, not committed defaults. Same-host DBeaver can
connect without exposing the database to the LAN. If a trusted device on your
LAN must connect, set `POSTGRES_BIND_ADDRESS=0.0.0.0` in the private `.env`,
restrict inbound port `5432` with the host firewall to that device/network,
and connect using this computer's LAN address. Do not expose PostgreSQL to the
public Internet.

The PostgreSQL data volume is named `balancia-postgres-data`. Stopping/removing
the containers does not remove this volume:

```sh
docker compose down
docker compose up -d
```

To deliberately delete the database and all its data, use
`docker compose down -v`. This cannot be undone.

On this Ubuntu machine, Docker is installed system-wide. Use Docker commands
with `sudo` (for example, `sudo docker compose up --build -d`) unless your
account has separately been granted Docker socket access. The current `.env`
uses PostgreSQL host port `15432` because ports `5432` and `5433` were already
occupied; use the port shown in `.env` when configuring DBeaver.

## Health checks and troubleshooting

```sh
docker compose ps
docker compose logs --tail=100 db backend frontend
curl --fail http://localhost:5173/api/health
curl --fail http://localhost:5173/api/empresas
```

Wait until `db`, `backend`, and `frontend` report healthy. The database health
check uses `pg_isready`; the backend checks `/api/health`; Nginx checks its
local HTTP response. If port `5432` is already in use, change `POSTGRES_PORT`
in `.env` and use the same port in DBeaver. If port `5173` is busy, change
`FRONTEND_PORT`.

## Database integration and current scope

The `docker` Spring profile connects to PostgreSQL using the private values in
`.env`. Flyway creates the `empresas` table and inserts three sample companies
the first time the database starts. `GET /api/empresas` reads those records from
PostgreSQL; the named volume preserves them when containers are recreated.
Non-container development continues to use H2 and the same sample companies.

Flyway retains the original V1 company migration and adds V2 accounts/company
access and V3 accounting workflow tables. These migrations do not delete or
rewrite existing company rows. The current backend increment supports manual
CSV voucher imports, duplicate suppression, provenance, versioned mechanical
checks with separately recorded operator resolutions, versioned declaration
drafts, maker/checker approval, manually recorded presentation evidence, and
read-only audit history. Workflows require an authenticated internal account
with access to the target company.

### Manual CSV and accounting API

The manual-import adapter accepts UTF-8 CSV only (maximum 2 MiB), without
embedded newlines in quoted cells. Required header names (column order may vary):

```csv
operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id
COMPRA,2026-12,20123456789,FACTURA,F001,123,2026-12-03,PEN,120.00,21.60,141.60,source-123
```

Upload as multipart field `archivo` to
`POST /api/empresas/{ruc}/importaciones`. `GET /api/importaciones?empresaRuc=...&periodo=...`
returns up to 100 recent batches with counts and rejected-row details.
`GET /api/comprobantes?empresaRuc=...&periodo=...` and
`GET /api/comprobantes/{id}` return persisted records, original source row,
filename/hash/line provenance, and validation results. Duplicate source IDs or
business identities are skipped. Invalid rows are counted as rejected; valid
rows in the same file can still be imported.

The active mechanical checks have explicit versions and report RUC format,
date/period, amount arithmetic, and supported currency discrepancies. They
are operational warnings only: “sin alertas” is not tax acceptance,
deductibility, or a professional decision. Operators append human outcomes
using `POST /api/comprobantes/{id}/resoluciones`; a later
`POST /api/comprobantes/{id}/validaciones` creates a new run without deleting
older results or resolutions.

Operators create declaration drafts with
`POST /api/empresas/{ruc}/declaraciones` and a JSON object in `payload`;
version changes use `POST /api/declaraciones/{id}/versiones`, and sending for
review uses `/revision`. A different administrator must approve or return the
current version through `/aprobacion`. Internal approval is not official
presentation. After a human uses the official channel, an internal user may
record reference/date/result/evidence through `/presentaciones`; this endpoint
does not contact SUNAT. `GET /api/declaraciones` and
`GET /api/declaraciones/{id}` expose internal history only.
`GET /api/auditoria` is administrator-only and returns the most recent 100
events. All state-changing calls require the session and CSRF token described
above.

Documents/quarantine and secure storage, account and assignment administration,
calendar/notification workflows, client publication/reports, and live SUNAT or
SIRE integration remain future work. The app does not automatically submit
declarations. The CSV route is a safe manual adapter; no live external
integration or credentials are configured. Do not expose this development
application to the public Internet.

**Current local runtime caveat:** the source contains Flyway migrations V1–V3,
but the currently running backend image and database may still be on V1 until
the backend is rebuilt and restarted with `docker compose up --build -d
backend`. Flyway applies the additive migrations at startup; do not delete the
named volume. Check container health and the migration version in PostgreSQL
before using the new workflow routes.
