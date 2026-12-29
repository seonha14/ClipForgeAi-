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
# File verifikasi URL TikTok: vite mengosongkan dist/ saat build, jadi salin
# lagi ke dist — tanpa ini image hasil Actions menyajikan index.html di URL
# verifikasi itu (pernah kejadian di v33).
RUN cp tiktok8OxxmAk00UH2gcaO6rm1MPpm4122TQ0R.txt dist/
RUN cp "tiktok-developers-site-verification=2F5D9E4b.txt" dist/
RUN cp tiktoklzr92S7cC42SPQxqaXFFjHcmcTAi3Q8m.txt dist/

# Fly.io menyuntik PORT lewat env; nilai default di sini hanya fallback
# (server.ts membaca process.env.PORT || 3000).
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "dist/server.cjs"]
