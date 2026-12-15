# Servizio vettori del glossario: docker build -t glossario-vettori . && docker run -d --restart unless-stopped \
#   -p 127.0.0.1:8787:8787 -v glossario-modelli:/app/modelli --env-file .env glossario-vettori
FROM node:22-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY server.mjs ./
ENV PORTA=8787 CACHE_MODELLI=/app/modelli
EXPOSE 8787
USER node
CMD ["node", "server.mjs"]
