# Multi-stage production Dockerfile (Node 24 with native node:sqlite)
FROM node:24-alpine AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HTTPS_ENABLED=false
ENV FORCE_HTTPS=true

COPY package*.json ./
RUN npm ci --omit=dev

COPY server/ ./server/
COPY --from=client-builder /app/client/dist ./client/dist

# Ensure non-root user owns runtime data/logs/uploads directories
RUN mkdir -p /app/server/data /app/server/logs /app/server/uploads && \
    chown -R node:node /app/server/data /app/server/logs /app/server/uploads

USER node
EXPOSE 3001
CMD ["node", "server/index.js"]
