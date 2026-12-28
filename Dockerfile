# Soft Hands in one container: nginx serving the static app in public/.
# Built on the VPS by scripts/deploy-production.ps1 (docker compose -f docker-compose.deploy.yml build).
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html

# After the files, so only this layer changes with the commit. Stamping sw.js is what makes phones update.
# /version.txt is what the deploy script checks.
ARG GIT_REF=unknown
RUN echo "$GIT_REF" > /usr/share/nginx/html/version.txt \
 && sed -i "s/__VERSION__/$GIT_REF/" /usr/share/nginx/html/sw.js

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1/version.txt"]
