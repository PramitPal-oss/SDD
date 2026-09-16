# Build context is the workspace root (employee-internal-transfer-starter).

FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci

COPY apps/web ./apps/web

# Vite inlines these at build time, so they are build arguments rather than runtime environment.
# The default base URL is relative: nginx proxies /api to the api service.
ARG VITE_API_BASE_URL=/api
ARG VITE_DEV_AUTH_ENABLED=false
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_DEV_AUTH_ENABLED=$VITE_DEV_AUTH_ENABLED

RUN npm run build --workspace apps/web


FROM nginx:alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
