FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY server ./server
COPY shared ./shared
COPY src ./src
RUN npm run build

FROM node:20-bookworm-slim
WORKDIR /app
ENV HOST=0.0.0.0
ENV PORT=8787
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --include=dev
COPY server ./server
COPY shared ./shared
COPY --from=build /app/dist ./dist
EXPOSE 8787
CMD ["npm", "start"]
