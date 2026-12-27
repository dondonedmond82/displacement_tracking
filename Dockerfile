FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN npm run build:web
USER node
EXPOSE 3000
CMD ["npx", "tsx", "src/server/index.ts"]
