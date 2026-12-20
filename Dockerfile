FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=3000

# The app has no runtime dependencies: Node 24 runs TypeScript directly (type stripping).
COPY package.json ./
COPY src ./src
COPY public ./public

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "src/index.ts"]
