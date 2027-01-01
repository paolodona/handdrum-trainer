## Deploying

Read [docs/DEPLOYING.md](docs/DEPLOYING.md) before deploying. In short: push `main`, then `scripts/deploy.sh` (Linux/macOS) or `scripts/deploy-production.ps1` (Windows). Both run the tests (`scripts/gate.sh`) first. Pushing does not deploy. Do not skip the tests unless asked to.
