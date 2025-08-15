# Multi-stage Dockerfile for NestJS monorepo

# Base stage with Node.js
FROM node:18-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY tsconfig*.json ./
COPY nest-cli.json ./
RUN npm ci --only=production && npm cache clean --force

# Development dependencies stage
FROM base AS deps
RUN npm ci
COPY . .
RUN npm run build

# Gateway service
FROM base AS gateway
COPY --from=deps /app/dist/apps/gateway ./dist/apps/gateway
COPY --from=deps /app/dist/libs ./dist/libs
COPY --from=deps /app/node_modules ./node_modules
EXPOSE 3001
CMD ["node", "dist/apps/gateway/main"]

# Broker Core service
FROM base AS broker-core
COPY --from=deps /app/dist/apps/broker-core ./dist/apps/broker-core
COPY --from=deps /app/dist/libs ./dist/libs
COPY --from=deps /app/node_modules ./node_modules
EXPOSE 3002
CMD ["node", "dist/apps/broker-core/main"]

# Delivery service
FROM base AS delivery
COPY --from=deps /app/dist/apps/delivery ./dist/apps/delivery
COPY --from=deps /app/dist/libs ./dist/libs
COPY --from=deps /app/node_modules ./node_modules
EXPOSE 3003
CMD ["node", "dist/apps/delivery/main"]

# Admin API service
FROM base AS admin-api
COPY --from=deps /app/dist/apps/admin-api ./dist/apps/admin-api
COPY --from=deps /app/dist/libs ./dist/libs
COPY --from=deps /app/node_modules ./node_modules
EXPOSE 3004
CMD ["node", "dist/apps/admin-api/main"]

