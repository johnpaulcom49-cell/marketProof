# MarketProof API container. The frontend is a static Vite build (see DEPLOYMENT.md).
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# Production dependencies only (API runtime: express, supabase-js, zod, dotenv, ...)
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --prod --frozen-lockfile

COPY server ./server

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/health || exit 1

CMD ["node", "server/index.js"]
