# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json turbo.json ./
COPY packages/protocol/package.json ./packages/protocol/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --frozen-lockfile --filter @agent-office/protocol... --filter @agent-office/web...

COPY packages/protocol ./packages/protocol
COPY apps/web ./apps/web

RUN pnpm --filter @agent-office/protocol build && pnpm --filter @agent-office/web build

FROM nginx:1.27-alpine AS runner

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
