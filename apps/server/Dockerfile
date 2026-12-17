# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS builder
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json turbo.json ./
COPY packages/protocol/package.json ./packages/protocol/
COPY apps/server/package.json ./apps/server/

RUN pnpm install --frozen-lockfile --filter @agent-office/protocol... --filter @agent-office/server...

COPY packages/protocol ./packages/protocol
COPY apps/server ./apps/server

RUN pnpm --filter @agent-office/protocol build && pnpm --filter @agent-office/server build

FROM node:22-bookworm-slim AS runner
WORKDIR /app

# Install Chromium for the sandboxed Browser QA Tester agent + curl for healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ca-certificates \
    curl \
    fonts-liberation \
    fonts-noto-core \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3005
ENV HOST=0.0.0.0
ENV CHROME_BIN=/usr/bin/chromium
ENV WORKSPACE_ROOT=/app/workspace-sandbox

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/protocol/package.json ./packages/protocol/
COPY apps/server/package.json ./apps/server/

RUN pnpm install --prod --frozen-lockfile --filter @agent-office/protocol... --filter @agent-office/server...

COPY --from=builder /app/packages/protocol/dist ./packages/protocol/dist
COPY --from=builder /app/apps/server/dist ./apps/server/dist

RUN mkdir -p /app/workspace-sandbox

EXPOSE 3005

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3005/health || exit 1

CMD ["node", "apps/server/dist/index.js"]
