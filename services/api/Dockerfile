FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
COPY migrations ./migrations
COPY public ./public
ENV NODE_ENV=production
EXPOSE 8080
CMD ["sh","-c","node src/migrate.js && node src/server.js"]
