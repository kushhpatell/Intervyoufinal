## Build stage
FROM node:20-alpine AS build
WORKDIR /app

# Copy server sources
COPY server/package.json server/package-lock.json* ./server/
COPY server/ ./server/

WORKDIR /app/server
RUN npm ci --production=false --silent
RUN npm run build

## Production image
FROM node:20-alpine
WORKDIR /app

COPY --from=build /app/server/dist ./dist
COPY --from=build /app/server/package.json ./package.json
COPY --from=build /app/server/node_modules ./node_modules

EXPOSE 3000
CMD [ "node", "dist/index.js" ]
