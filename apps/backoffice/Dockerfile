# syntax=docker/dockerfile:1
# Build context is the repository root:  docker build -f apps/backoffice/Dockerfile .

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV NEXT_TELEMETRY_DISABLED=1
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
    pnpm install --frozen-lockfile --filter "@whitebank/backoffice..."

# 2. Build. No API address is needed here: it is read at request time.
FROM deps AS build
COPY apps/backoffice apps/backoffice
RUN pnpm --filter @whitebank/backoffice build

# 3. Runtime image: the standalone server only, not root.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
WORKDIR /app
# The standalone output mirrors the workspace layout, so server.js sits in apps/backoffice.
COPY --from=build /repo/apps/backoffice/.next/standalone ./
COPY --from=build /repo/apps/backoffice/.next/static ./apps/backoffice/.next/static
COPY --from=build /repo/apps/backoffice/public ./apps/backoffice/public
USER node
EXPOSE 3000
CMD ["node", "apps/backoffice/server.js"]
