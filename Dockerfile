FROM node:24-slim
WORKDIR /app
COPY package.json ./
COPY . .
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0 DATA_DIR=/data BROWSER_LOGIN=0
VOLUME /data
EXPOSE 3000
USER node
CMD ["node", "server.mjs"]
