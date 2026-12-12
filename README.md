# BioContextAI Web Application

This is the website for the BioContextAI project, a community initiative to organize and extend biomedical MCP servers. The website is based on Next.js with Better Auth authentication. It contains the BioContextAI Registry frontend, which builds on the [BioContextAI Registry repository](https://github.com/biocontext-ai/registry) and follows Schema.org ontologies. It also hosts BioContextAI Chat, a chatbot built with the Vercel AI SDK that can use any MCP server from the registry.

## Publication

You can find our Nature Biotechnology correspondence here: [https://www.nature.com/articles/s41587-025-02900-9](https://www.nature.com/articles/s41587-025-02900-9).

If our work is useful to your research, please cite it as below.

```bibtex
@article{BioContext_AI_Kuehl_Schaub_2025,
  title={BioContextAI is a community hub for agentic biomedical systems},
  url={http://dx.doi.org/10.1038/s41587-025-02900-9},
  urldate = {2025-11-06},
  doi={10.1038/s41587-025-02900-9},
  year = {2025},
  month = nov,
  journal={Nature Biotechnology},
  publisher={Springer Science and Business Media LLC},
  author={Kuehl, Malte and Schaub, Darius P. and Carli, Francesco and Heumos, Lukas and Hellmig, Malte and Fernández-Zapata, Camila and Kaiser, Nico and Schaul, Jonathan and Kulaga, Anton and Usanov, Nikolay and Koutrouli, Mikaela and Ergen, Can and Palla, Giovanni and Krebs, Christian F. and Panzer, Ulf and Bonn, Stefan and Lobentanzer, Sebastian and Saez-Rodriguez, Julio and Puelles, Victor G.},
  year={2025},
  month=nov,
  language={en},
}
```

## Getting Started

### 1. Clone the repository and install dependencies

You need Node.js 24 (see `.nvmrc`) and Docker for the local database.

```bash
git clone https://github.com/biocontext-ai/website.git
cd website
nvm use
npm install
```

### 2. Configure your local environment

Copy the example file to `.env.local`, which Git ignores, and fill in the OAuth credentials and API keys you need:

```bash
cp .env.local.example .env.local
```

### 3. Start the local database

The site stores its data in Postgres. For development, `docker-compose.yml` starts a Postgres 17 container on port 5435, and `.env.local` and `.env.test` already point at it:

```bash
npm run db:up        # start the container
npm run db:migrate   # apply all migrations to it
npm run db:down      # stop it again; the data is kept
```

Maintainers with read access to production can replace the local database with a scrubbed copy. Put `REMOTE_DATABASE_URL` into a `.env.remote` file (gitignored) and run `npm run db:seed`. The script only reads from the remote database, and it removes OAuth tokens, sessions and user email addresses from the copy.

### 4. Start the application

```bash
npm run dev
```

To try the production build locally:

```bash
npm run build
npm run start
```

### 5. Import registry data

A fresh database has no MCP servers. With the dev server running and `CRON_SECRET` set in `.env.local`, run the same jobs that production runs on a schedule:

```bash
npm run jobs -- registry-update
npm run jobs -- stars readme
```

The second command needs a GitHub token in `GITHUB_TOKEN`; `gh auth token` prints one. You can run the jobs again at any time. `npm run jobs` without a job name lists all of them.

### Tests

```bash
npm run test:unit    # fast unit tests, no server or database needed
npm run build:test   # production build with .env.test
npm test             # Playwright end-to-end tests against that build
```

## Deployment

The site runs as a Docker container behind a reverse proxy, and the public domain is proxied through Cloudflare. The image runs `npm start` as an unprivileged user. `npm start` first applies pending database migrations and then starts the server, so any platform that builds the app and runs `npm start` gets the same behaviour.

```bash
docker build --build-arg NEXT_PUBLIC_BASE_URL=https://biocontext.ai -t biocontext-website .
docker run --env-file <runtime env file> -p 127.0.0.1:3000:3000 biocontext-website
```

`NEXT_PUBLIC_BASE_URL` is compiled into the browser bundle, so it has to be passed when the image is built. All other variables (database URL, secrets, API keys) are read when the container starts. The build itself does not need to reach the production database.

The container listens on `PORT` (default 3000) and reports its state at `GET /api/health`, which returns 503 when the database is unreachable. The Docker `HEALTHCHECK` uses that endpoint.

### Deploying with Dokku

The production site runs on [Dokku](https://dokku.com). Every push to the `prod` branch starts the workflow in `.github/workflows/deploy.yaml`. It builds the image, pushes it to the GitHub container registry and tells Dokku to deploy that exact image by its digest. Dokku reads `app.json` from the image:

- `healthchecks`: Dokku sends traffic to a new container only after `/api/health` answers, so a release that cannot reach the database never goes live.
- `cron`: the scheduled jobs listed below. Dokku runs each one in a short-lived container that has the app's environment variables.

The workflow only runs when the repository variable `DOKKU_DEPLOY` is `true`, so pushes to `prod` start no Dokku deploy while the site is still hosted elsewhere. It also needs a GitHub environment named `production` with three secrets:

| Secret | Content |
| --- | --- |
| `DOKKU_GIT_REMOTE_URL` | `ssh://dokku@<server>:22/<app>` |
| `DOKKU_SSH_PRIVATE_KEY` | A private key that Dokku accepts for this app |
| `DOKKU_SSH_HOST_KEY` | The server's line from `ssh-keyscan -t ed25519 <server>` |

The cron jobs reach the app over a Dokku network instead of the public domain. Set this up once on the server:

```bash
dokku network:create <app>-net
dokku network:set <app> attach-post-create <app>-net
dokku config:set <app> CRON_TARGET_URL=http://<app>.web:3000
```

### Reverse proxy and client IPs

Rate limits and logs use the visitor's IP address. The app reads the address that connected to the reverse proxy from the last entry of `X-Forwarded-For`, which the proxy appends to every request. When that address belongs to Cloudflare's published ranges, the app takes the visitor's address from `CF-Connecting-IP`; otherwise it uses the connecting address itself, so a visitor who bypasses Cloudflare cannot fake their IP. If the site is not behind Cloudflare, set `TRUST_PROXY_MODE=proxy`. With `TRUST_PROXY_MODE=none`, no forwarding header is trusted and anonymous requests to rate-limited endpoints are refused. IPv6 visitors share one rate-limit bucket per /64 network.

This only works if nobody can send forged forwarding headers to the app:

- Configure the reverse proxy so that it trusts forwarded headers from nobody. It must not keep `X-Forwarded-For` or `X-Real-IP` values from incoming requests, not even from Cloudflare's addresses.
- Publish the container port only on `127.0.0.1` or on a private network that the reverse proxy uses. Anyone who can reach the app port directly can claim any IP address.
- Optionally, turn on Cloudflare's Authenticated Origin Pulls so that the proxy accepts HTTPS connections only from Cloudflare.

The Cloudflare ranges are embedded in `lib/client-ip.ts`. Cloudflare rarely changes them, but compare them with <https://www.cloudflare.com/ips/> from time to time.

### Database migrations in production

Every deploy brings the database up to date by itself, because `npm start` runs `prisma migrate deploy` before it starts the server. Prisma holds a Postgres lock while it migrates, so two containers that start at the same time never apply a migration twice.

Each migration runs in a transaction. If one fails, the database stays exactly as it was before that migration and the server does not start. Prisma then marks the migration as failed and refuses to continue until you have fixed the cause and run `npx prisma migrate resolve --rolled-back <migration name>` with the production `DATABASE_URL`. The next deploy applies it again.

The old container keeps serving while the new one migrates, so write migrations that the previous release can still run on. Before you merge a migration, rehearse it on a fresh local copy (`npm run db:seed`, then `npm run db:migrate`).

The release that replaced Auth.js with Better Auth breaks this rule once: sign-in on the old container fails for the short time between the migration and the new server being ready. That release also copies the user, account and session tables into the schema `pre_better_auth_backup` before it changes them. Once sign-in works for existing GitHub and LinkedIn accounts, remove the copy with `DROP SCHEMA "pre_better_auth_backup" CASCADE;`.

### Database connection pool

Each container keeps a small Postgres connection pool. Three optional variables tune it: `DATABASE_POOL_MAX` (default 5 connections), `DATABASE_POOL_CONNECTION_TIMEOUT_MS` (default 5000) and `DATABASE_POOL_IDLE_TIMEOUT_MS` (default 30000).

### Scheduled jobs

Each job is an HTTP endpoint that needs the header `Authorization: Bearer <CRON_SECRET>`; requests without it get a 401. Each endpoint accepts at most 20 calls per minute and 100 per day, and answers 429 above that. `scripts/cron.mjs` calls these endpoints by job name, and `app.json` runs it on the schedules below. It sends requests to `CRON_TARGET_URL` (default `http://localhost:3000`).

| Job | Endpoint | Method | What it does | Schedule (UTC) |
| --- | --- | --- | --- | --- |
| `registry-update` | `/api/registry/update` | POST | Syncs MCP servers from the BioContextAI registry | `0 2 * * *` |
| `sync-official` | `/api/registry/sync-official` | POST | Matches our servers with the official MCP Registry (names, versions, deprecations). Each call works for about 50 seconds and continues where the last one stopped. | `20 * * * *` |
| `stars` | `/api/registry/stars` | GET | Refreshes GitHub stars and repository data | `0 3 * * *` |
| `readme` | `/api/registry/readme` | GET | Refreshes server READMEs from GitHub and GitLab | `15 3 * * *` |
| `ratelimit-cleanup` | `/api/cron/ratelimit-cleanup` | GET | Deletes rate-limit records older than two days | `30 3 * * *` |

Without Dokku, any scheduler can run `node scripts/cron.mjs <job>` with `CRON_SECRET` and `CRON_TARGET_URL` set, or send the same requests with `curl`. The registry and README jobs can take a few minutes. Call the container directly rather than through Cloudflare, which cuts requests off after about 100 seconds.

## Acknowledgements

Partly based on the Auth.js Next.js example (licensed under the [ISC License](https://github.com/nextauthjs/next-auth/blob/main/LICENSE)).

## License

Apache 2.0
