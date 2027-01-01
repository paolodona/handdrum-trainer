# Deploying to handpan.paolodona.com

How to deploy: [DEPLOYING.md](DEPLOYING.md). This page covers the server setup and troubleshooting.

Same pattern as the other apps on the Hetzner VPS:

- **Cloudflare** is in front (proxied, SSL mode Full, Always Use HTTPS).
- **Nginx Proxy Manager** (NPM) owns ports 80 and 443 and terminates TLS (Let's Encrypt).
- The app is its own compose stack (`docker-compose.deploy.yml`) on the external `proxy` network. No published ports.
- **Deploys go from the PC.** The server builds what is on `origin/main`.

| Thing | Value |
|---|---|
| Compose project / service | `handpan-prod` / `handpan` |
| Container, port | `handpan-prod-handpan-1`, 80 |
| Clone on the VPS | `/opt/handpan-production` |
| SSH host and user | 1Password item `whatevernote deploy` (or the git-ignored `scripts/deploy.local`: `host=...`, `user=...`) |

There are no secrets, no database and nothing to back up: progress is saved on the phone.
It must be served over HTTPS, or the phone blocks the microphone and offline use.

## One-time setup

1. `scripts/setup-server.ps1`, in your own terminal (asks for the server sudo password), clones the repo on the VPS.
2. `scripts/deploy-production.ps1` starts the container.
3. Cloudflare, zone `paolodona.com`: record **A**, name `handpan`, the VPS IP, **DNS only** for now.
4. NPM (port 81), add a Proxy Host:
   - Domain `handpan.paolodona.com`, scheme `http`, forward to `handpan-prod-handpan-1` port `80`.
   - Cache Assets **off**, Block Common Exploits on.
   - SSL: new Let's Encrypt certificate, Force SSL, HTTP/2.
5. Cloudflare: switch the record to **Proxied**.

## Deploy an update

Commit, push `main`, then:

```powershell
scripts/deploy.sh                          # Linux/macOS
scripts/deploy-production.ps1              # Windows: tests, build and restart on the VPS, verify
scripts/deploy-production.ps1 -SkipTests
```

Phones update on their own. The build stamps the commit into `sw.js`; an installed app notices,
downloads the whole new release, and reloads once nothing is playing.

## Roll back

Revert the bad commit on `main`, push, and deploy again.

## Troubleshooting

```bash
cd /opt/handpan-production
docker compose -f docker-compose.deploy.yml ps
docker compose -f docker-compose.deploy.yml logs --tail 100 handpan
```

A 502 from NPM means the container is down or the forward hostname is wrong.
