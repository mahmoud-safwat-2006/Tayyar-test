FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S tayyar && adduser -S tayyar -G tayyar
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
COPY public ./public
RUN mkdir -p uploads && chown -R tayyar:tayyar /app
USER tayyar
EXPOSE 8001
CMD ["node", "dist/server.js"]