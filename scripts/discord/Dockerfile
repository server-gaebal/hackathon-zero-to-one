FROM node:22-alpine
WORKDIR /opt/xauna
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir .xauna-discord && chown node:node .xauna-discord
COPY scripts/discord/*.mjs ./scripts/discord/
USER node
VOLUME /opt/xauna/.xauna-discord
CMD ["node", "scripts/discord/run.mjs"]
