# Build context is the workspace root (codebase/). Build with:
#   docker build -f apps/admin/Dockerfile -t airlock-admin .
#
# The Node tag must match .tool-versions — CI asserts it.
FROM node:24.21.0-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
RUN npm install -g pnpm@12.13.0
WORKDIR /app

FROM base AS deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/tsconfig/package.json packages/tsconfig/
COPY packages/contracts/package.json packages/contracts/
COPY apps/admin/package.json apps/admin/
RUN pnpm install --frozen-lockfile --filter admin... --filter .

FROM deps AS build
COPY packages packages
COPY apps/admin apps/admin
# The admin's in-memory mock imports the database's seed data. This line goes
# away with the mock, once the admin reads from the real API.
COPY apps/api/prisma/seed-data apps/api/prisma/seed-data
COPY turbo.json ./
RUN pnpm turbo run build --filter=admin

# --- runtime ----------------------------------------------------------------
# Next's standalone output already contains the server and its dependencies,
# so the runtime stage needs no package manager and no install step.
# Plain node, not `base`: the standalone bundle needs no package manager.
FROM node:24.21.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/apps/admin/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=build --chown=node:node /app/apps/admin/public ./apps/admin/public
USER node
EXPOSE 3000
CMD ["node", "apps/admin/server.js"]
