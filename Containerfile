FROM node:24-alpine

WORKDIR /app

RUN useradd -m -u 1000 webhook

RUN npm ci --only=production

COPY --chown=webhook config.js config.js
COPY --chown=webhook email-user-mapping.js email-user-mapping.js
COPY --chown=webhook openproject-client.js openproject-client.js
COPY --chown=webhook package.json package.json
COPY --chown=webhook packagge-lock.json package-lock.json
COPY --chown=webhook server.js server.js
COPY --chown=webhook slack-handler.js slack-handler.js

USER webhook

EXPOSE 3000

CMD ["npm", "start"]