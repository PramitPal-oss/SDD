# Build context is the workspace root (employee-internal-transfer-starter), because npm workspaces
# resolve dependencies from the root package-lock.json.

FROM node:20-alpine AS build
WORKDIR /app

# Copy manifests first so dependency installation is cached independently of source changes.
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci

COPY apps/api ./apps/api
RUN npm run build --workspace apps/api


FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/apps/api/dist ./apps/api/dist

# Migrations travel with the image so the same artefact can be used to inspect or re-apply schema.
COPY apps/api/migrations ./apps/api/migrations

USER node
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
