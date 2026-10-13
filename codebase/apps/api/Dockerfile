# Build context is the workspace root (codebase/), because the API depends on
# packages/contracts. Build with:
#   docker build -f apps/api/Dockerfile -t airlock-api .
#
# Debian slim, not Alpine: Prisma needs glibc and OpenSSL, and musl costs an
# afternoon of debugging. The Node tag must match .tool-versions — CI asserts it.
FROM node:24.21.0-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
RUN npm install -g pnpm@12.13.0
WORKDIR /app

# --- dependencies -----------------------------------------------------------
# Manifests are copied before source so this layer caches across code edits.
FROM base AS deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/tsconfig/package.json packages/tsconfig/
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter api...

# --- build ------------------------------------------------------------------
FROM deps AS build
COPY packages packages
COPY apps/api apps/api
COPY turbo.json ./
RUN pnpm turbo run build --filter=api

# --- production dependencies ------------------------------------------------
# A separate install with --prod. `pnpm deploy --prod --legacy` does not
# actually prune devDependencies, which left TypeScript and the Prisma CLI in
# the image (~600MB of waste), so install them properly instead.
FROM base AS prod-deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/tsconfig/package.json packages/tsconfig/
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --prod --filter api...

# --- runtime ----------------------------------------------------------------
# Plain node, not `base`: the runtime needs no package manager, and dropping
# pnpm from this layer saves a couple of hundred megabytes.
FROM node:24.21.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
# No config baked in: 12-factor III. Everything arrives at `docker run` time.
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build --chown=node:node /app/packages/contracts/package.json ./packages/contracts/package.json
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=node:node /app/apps/api/package.json ./apps/api/package.json
USER node
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["node", "dist/main.js"]
