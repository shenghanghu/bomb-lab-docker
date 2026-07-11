FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build \
    && npm prune --omit=dev

FROM node:24-bookworm-slim AS runtime

ARG DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        binutils \
        ca-certificates \
        coreutils \
        gdb \
        tini \
        util-linux \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server

COPY lab/bomb.tar /tmp/bomb.tar
RUN mkdir -p /tmp/bomb-src /opt/bomb \
    && tar --extract --file=/tmp/bomb.tar --directory=/tmp/bomb-src \
        --no-same-owner --no-same-permissions \
    && test -f /tmp/bomb-src/bomb/bomb \
    && install -o root -g root -m 0555 /tmp/bomb-src/bomb/bomb /opt/bomb/bomb \
    && rm -rf /tmp/bomb.tar /tmp/bomb-src

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3101 \
    BOMB_PATH=/opt/bomb/bomb \
    RUNTIME_NAME="Docker / Debian Linux (amd64)" \
    HOME=/tmp

USER node

EXPOSE 3101

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist-server/server/index.js"]
