# ---- Backend API image ----
FROM node:20-alpine

# Small init so signals (SIGTERM) are forwarded properly
RUN apk add --no-cache tini

WORKDIR /app

# Install production dependencies first (better layer caching)
COPY package*.json ./
RUN npm ci --omit=dev

# Copy source
COPY . .

# Make the entrypoint readable + executable for all users (the container
# runs as the non-root "node" user, so 755 is required — not just +x, which
# would preserve the source file's owner-only bits and cause a
# "Permission denied" at startup).
RUN cp docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh \
  && chmod 755 /usr/local/bin/docker-entrypoint.sh

# Run as the built-in non-root "node" user
USER node

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# Simple container healthcheck against the /health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--", "docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
