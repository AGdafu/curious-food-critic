# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim

# Build tools for the native module (better-sqlite3); prebuilt binaries are
# normally used, these are a fallback so the build never breaks.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Install all deps (devDependencies are needed to run `next build`).
COPY package.json package-lock.json ./
RUN npm ci

# App source (see .dockerignore — local node_modules / data / uploads excluded).
COPY . .

RUN npm run build

EXPOSE 3000

# On boot: keep the SQLite file and uploaded images on the mounted volume
# (/app/data). public/uploads is symlinked onto the volume so images persist
# across deploys/restarts and are still served by `next start`.
CMD ["sh","-c","mkdir -p /app/data/uploads && rm -rf /app/public/uploads && ln -s /app/data/uploads /app/public/uploads && exec npm run start"]
