# syntax=docker/dockerfile:1
# Build context is the repository root:  docker build -f docker/simulated/Dockerfile .
#
# One small image for the systems simulated outside lending (ADR-005 R6): the
# borrower's app, its loan microservice, the customer profile service, the
# fraud check and the e-signature service. They are plain JavaScript on
# Node's standard library, so there is nothing to install and nothing to
# build: the image is Node and the source. Each container runs one of them,
# named by its command in docker-compose.yml.
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY simulated-services simulated-services
COPY simulated-borrower-app simulated-borrower-app
# The services import the kit by its package name. In the workspace pnpm
# links it; here one link does the same.
RUN mkdir -p node_modules/@whitebank \
 && ln -s /app/simulated-services/kit node_modules/@whitebank/sim-kit \
 # Where a service that keeps state writes its one file. A volume mounted
 # here takes this ownership the first time it is used.
 && mkdir -p /data && chown node:node /data
USER node
