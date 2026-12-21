FROM node:22-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=10000
ENV DATABASE_FILE=/var/lib/neil-8-tino/universe.sqlite
ENV UPLOAD_DIR=/var/lib/neil-8-tino/uploads

RUN mkdir -p /var/lib/neil-8-tino/uploads

EXPOSE 10000

CMD ["node", "server.js"]
