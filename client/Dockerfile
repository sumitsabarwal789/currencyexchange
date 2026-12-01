# ---- base ----
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./

# ---- dev: Vite HMR, source is bind-mounted by compose ----
FROM base AS dev
RUN npm install
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev"]

# ---- build: static bundle ----
FROM base AS build
RUN npm install
COPY . .
RUN npm run build

# ---- prod: nginx serves the bundle and proxies /api to the server ----
FROM nginx:1.27-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
