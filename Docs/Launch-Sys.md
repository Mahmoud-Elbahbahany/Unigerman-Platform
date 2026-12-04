# UniGerman platform — launch and operations guide

All commands run from the repository root:

```text
/run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance Projects/unigerman-Platform
```

```bash
cd "/run/media/mahmoud-g-m/__Chaos__10011_1/EmpireOfChaos/Freelance Projects/unigerman-Platform"
```

Docker Compose reads `docker-compose.yml` and, when present, `docker-compose.override.yml`. The override mounts `./backend` into Django and Celery, sets `DJANGO_DEBUG=True`, and starts Gunicorn with `--reload`.

## What is running

| Service | Container | Role |
|---|---|---|
| nginx | `unigerman_nginx` | Host ports 80 and 443. Proxies the site and `/api/` . 5 MB upload cap. |
| frontend | `unigerman_frontend` | Built React app. No host port; Nginx reaches it on the Docker network. |
| django | `unigerman_django` | Gunicorn, internal port 8000. |
| celery_worker | `unigerman_celery` | Celery worker and beat (payments, email, order reconciliation). |
| pgbouncer | `unigerman_pgbouncer` | Postgres pool on port 6432. Django connects here. |
| postgres | `unigerman_postgres` | PostgreSQL 16. Data volume `postgres_data`. |
| redis | `unigerman_redis` | Cache (db 0), Celery broker (db 1), results (db 2). Volume `redis_data`. |

Start order is enforced by health checks: Postgres, then PgBouncer and Redis, then Django and Celery, then Nginx. Nginx also waits until the frontend container has started.

## Prerequisites

- Docker Engine 24+ and Docker Compose v2 (`docker compose version`)
- Host ports **80** and **443** free
- A `.env` file in the repository root

## Environment

Create `.env` once:

```bash
cp .env.example .env
```

Do not commit `.env`.

Required before the first boot:

| Variable | Purpose |
|---|---|
| `DJANGO_SECRET_KEY` | Django signing key (at least 50 characters) |
| `POSTGRES_DB` | Database name (default `unigerman`) |
| `POSTGRES_USER` | Database role (default `unigerman_app`) |
| `POSTGRES_PASSWORD` | That role's password |

Keep these hostnames as in `.env.example`. They are Docker service names, not `localhost`:

- `POSTGRES_HOST=postgres`
- `PGBOUNCER_HOST=pgbouncer`
- `REDIS_URL=redis://redis:6379/0`
- `CELERY_BROKER_URL=redis://redis:6379/1`
- `CELERY_RESULT_BACKEND=redis://redis:6379/2`

Checkout, Paymob webhooks, and payment mail also need `PAYMOB_API_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_SECRET_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_ID`, `PAYMOB_API_BASE_URL`, `STAFF_NOTIFICATION_EMAIL`, and `DEFAULT_FROM_EMAIL`. `PAYMOB_HMAC_SECRET` must stay separate from `DJANGO_SECRET_KEY`.

Changing `.env` does not affect running containers. Recreate them:

```bash
docker compose up -d --force-recreate
```

`POSTGRES_PASSWORD` is applied only when the Postgres data volume is first created. Changing it later requires updating the role inside Postgres, or wiping `postgres_data` (see “Wipe data”).

## Start

First launch, or after Dockerfile / dependency changes:

```bash
docker compose up -d --build
```

Later starts, when images are already built:

```bash
docker compose up -d
```

The Django image does not migrate on boot. After `django` is healthy:

```bash
docker compose exec django python manage.py migrate
docker compose exec django python manage.py seed_catalog
```

`seed_catalog` loads 11 categories and 100 products and is safe to run again.

Optional staff user. The admin URL is `ADMIN_URL_PATH` in `.env` (default `secure-admin-portal/` in `backend/config/settings.py`):

```bash
docker compose exec django python manage.py createsuperuser
```

## Stop

Stop and remove containers and the project network. Named volumes stay, so the database, Redis, and the seeded catalog survive:

```bash
docker compose down
```

Pause containers without removing them (faster resume, same volumes):

```bash
docker compose stop
docker compose start
```

## Restart

Whole stack:

```bash
docker compose restart
```

One service (examples):

```bash
docker compose restart django
docker compose restart celery_worker
docker compose restart nginx
```

Recreate a single service after a config change:

```bash
docker compose up -d --force-recreate --no-deps django
```

## Status and health

```bash
docker compose ps
curl -fsS http://localhost/api/health/
```

A healthy API body looks like:

```json
{"status":"healthy","database_connected":true,"redis_connected":true}
```

| Surface | URL |
|---|---|
| Site | http://localhost/ |
| API health (plain HTTP; container healthcheck uses this) | http://localhost/api/health/ |
| HTTPS | https://localhost/ |

HTTP `/` redirects to HTTPS. A local certificate may be untrusted; use `curl -k` against HTTPS. HTTPS responses include HSTS, `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`.

These services should report `healthy`: `nginx`, `django`, `celery_worker`, `pgbouncer`, `postgres`, `redis`. `frontend` has no healthcheck; `running` is enough.

If a container stays unhealthy:

```bash
docker compose logs --tail=100 django
docker compose logs --tail=100 nginx
docker compose logs --tail=100 celery_worker
```

## Logs

Follow several services:

```bash
docker compose logs -f django celery_worker nginx
```

Last lines of one service:

```bash
docker compose logs --tail=200 django
```

Celery ping:

```bash
docker compose exec celery_worker celery -A config inspect ping
```

## Shell and database access

```bash
docker compose exec django bash
docker compose exec django python manage.py shell
docker compose exec postgres psql -U unigerman_app -d unigerman
docker compose exec redis redis-cli ping
```

Use the `POSTGRES_USER` and `POSTGRES_DB` values from `.env` if they differ from the defaults.

## Schema and catalog

```bash
docker compose exec django python manage.py showmigrations
docker compose exec django python manage.py makemigrations
docker compose exec django python manage.py migrate
docker compose exec django python manage.py seed_catalog
```

If `migrate` warns that an app’s models are not reflected in a migration, run `makemigrations` for that app, then `migrate` again. The running database does not pick up model edits until that migration is applied.

## Tests

```bash
docker compose exec django pytest
docker compose exec django ruff check .
docker compose exec frontend npm run test:unit
```

## Frontend dev server (optional)

Compose serves the built frontend through Nginx. For Vite on port 5173 while the API stays in Docker:

```bash
cd frontend
npm install
npm run dev
```

`.env.example` already lists `http://localhost:5173` in `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`. Restart Django after you change those values.

## Backup and restore

Postgres must be running. From the repository root:

```bash
./scripts/backup-db.sh
./scripts/restore-db.sh --test
```

`backup-db.sh` writes a gzipped dump under `BACKUP_DIR` (default `./backups`) and prunes files older than `BACKUP_RETENTION_DAYS` (default 30). When `pg_dump` is not on the host, the script dumps through the `unigerman_postgres` container.

`restore-db.sh --test` checks the newest archive and restores it into a drill target. Pass a specific archive path when you do not want the newest file. Read the script before restoring over the live `unigerman` database.

## Volumes

```bash
docker volume ls | grep unigerman
```

| Volume | Contents |
|---|---|
| `postgres_data` | PostgreSQL data directory |
| `redis_data` | Redis snapshot |
| `certs_data` | TLS material mounted into Nginx |

`docker compose down` keeps these volumes. `docker compose stop` also keeps them.

## Wipe data

This deletes the database, Redis contents, and certificate volume. Images stay.

```bash
docker compose down -v
```

Next start is a fresh database. Run `migrate` and `seed_catalog` again.

Remove images as well:

```bash
docker compose down -v --rmi local
```

## Rebuild

After `requirements.txt`, `package.json`, or Dockerfile changes:

```bash
docker compose up -d --build
```

Backend Python edits on the host are visible inside Django and Celery because the override bind-mounts `./backend`. Gunicorn is started with `--reload`. Frontend source changes are not live in the Compose frontend image; rebuild that service or use `npm run dev`:

```bash
docker compose up -d --build frontend
```

## Day-to-day checklist

1. `cd` to the repository root.
2. `docker compose up -d` (add `--build` after dependency or Dockerfile changes).
3. `docker compose ps` and `curl -fsS http://localhost/api/health/`.
4. After model changes: `makemigrations`, then `migrate`.
5. To shut down and keep data: `docker compose down`.
