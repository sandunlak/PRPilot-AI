# PRPilot AI

PRPilot AI provides a React dashboard backed by a FastAPI service for GitHub pull-request analysis, Groq-powered code review, Bandit security scans, and PostgreSQL persistence.

## Docker Compose architecture

The root `compose.yaml` defines:

- `frontend`: React/TypeScript production build served by Nginx on `http://localhost:8080`. Nginx proxies `/api/` to the `backend` Compose service, so browser requests use the same origin.
- `backend`: FastAPI served by Uvicorn on `http://localhost:8000`; host access is bound to loopback.
- `db`: PostgreSQL 17 Alpine on host loopback port `5432`.

The database uses the existing named volume `prpilot_postgres_data`, declared as an external volume. Compose will fail rather than create a replacement if that volume is absent. The PostgreSQL data directory is not copied, initialized, or otherwise changed by image builds. The internal application network limits database access to the backend; the backend also joins a separate egress network to reach GitHub and Groq.

## Environment setup

1. Create the root Compose environment file:

   ```sh
   cp .env.example .env
   ```

   Set `POSTGRES_PASSWORD` to the password already configured in the existing database volume. `POSTGRES_USER` and `POSTGRES_DB` default to the existing application values shown in the example; change them only if the volume uses different role/database names. PostgreSQL's image initialization variables do not change credentials in an already initialized data directory.

2. Create the backend environment file if it does not exist:

   ```sh
   cp backend/.env.example backend/.env
   ```

   Set `GROQ_API_KEY` to the key for the Groq account. Do not commit either `.env` file. GitHub access currently uses unauthenticated public API calls; no GitHub token is required by the current implementation.

The backend database connection uses `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. Compose supplies these from the PostgreSQL settings and service DNS. For standalone backend execution, supply these variables (or `DATABASE_URL`) in the process environment.

## Build and run

Before starting the stack, confirm the existing database container is no longer using port 5432 or mounting the same data volume. Only one PostgreSQL server may use the volume at a time. Do not start this Compose database alongside the existing server. Confirm the existing data directory is compatible with PostgreSQL 17 and retain the verified backup at `backups/prpilot_db_before_compose.dump`.

Build images:

```sh
docker compose build
```

Start after completing the database preflight:

```sh
docker compose up -d
```

Stop the application services without removing the database volume:

```sh
docker compose down
```

Do not use `docker compose down -v`, `docker volume rm`, or volume-prune commands for this project.

## Health, logs, and checks

Check service states and health:

```sh
docker compose ps
```

The database health check uses `pg_isready`; the backend health check requests `/health`; the frontend starts after the backend reports healthy. The backend API is available locally at `http://localhost:8000`, and the frontend is at `http://localhost:8080`.

Follow logs:

```sh
docker compose logs -f
docker compose logs -f backend
```

Validate Compose configuration without starting containers:

```sh
docker compose config --quiet
```

## PostgreSQL backup and preservation

The Compose volume declaration uses `name: prpilot_postgres_data` and `external: true`. Builds and normal `docker compose down` do not remove it. Compose will not create a replacement volume if the named volume is unavailable.

Keep a tested logical backup before changing PostgreSQL images or operating the database. The verified pre-Compose dump is `backups/prpilot_db_before_compose.dump`; the `backups/` directory is excluded from Git. After starting the Compose database, a fresh custom-format dump can be written from the host with:

```sh
mkdir -p backups
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > backups/prpilot_db_backup.dump
```

Store backups separately from the Docker volume and verify restore procedures against a separate test database before relying on them.