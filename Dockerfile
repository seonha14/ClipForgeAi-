# ClipForge AI — Dockerfile untuk deploy gratis di Fly.io
# Build: vite build (frontend) + esbuild server.ts -> dist/server.cjs
# Run: node dist/server.cjs (Express + Vite static, scheduler in-process)
FROM node:22-slim

WORKDIR /app

# Install deps dulu (layer cache): npm ci butuh package-lock.json
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Salin source lalu build
COPY . .
RUN mkdir -p uploads
RUN npm run build

# Fly.io menyuntik PORT lewat env; nilai default di sini hanya fallback
# (server.ts membaca process.env.PORT || 3000).
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "dist/server.cjs"]
