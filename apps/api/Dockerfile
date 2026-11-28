# syntax=docker/dockerfile:1
# Build context is the repository root:  docker build -f apps/api/Dockerfile .

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# pnpm comes from the version pinned in package.json ("packageManager").
RUN corepack enable
WORKDIR /repo

# 1. Dependencies, from the lockfile only. Cached until a manifest changes.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/backoffice/package.json apps/backoffice/
COPY packages/contracts/package.json packages/contracts/
COPY qa/package.json qa/
# Every package of the workspace has to be there for the lockfile to match,
# though none of these is installed into this image.
COPY simulated-services/kit/package.json simulated-services/kit/
COPY simulated-services/customer-profile/package.json simulated-services/customer-profile/
COPY simulated-services/fraud-check/package.json simulated-services/fraud-check/
COPY simulated-services/e-signature/package.json simulated-services/e-signature/
COPY simulated-borrower-app/app/package.json simulated-borrower-app/app/
COPY simulated-borrower-app/loan-service/package.json simulated-borrower-app/loan-service/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@whitebank/api..."

# 2. Build the contracts package, then the API.
FROM deps AS build
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter "@whitebank/api..." build
# A self-contained folder: compiled output plus production dependencies only.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @whitebank/api deploy --prod /out

# 3. Runtime image: no compiler, no dev dependencies, not root.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out .
USER node
EXPOSE 3001
# Pending migrations are applied on start-up (see src/database/typeorm.config.ts).
CMD ["node", "dist/main.js"]
