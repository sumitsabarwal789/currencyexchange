# One Dockerfile, one image for the whole app (API + React client).
#   target "dev"  -> runs Express (tsx watch) and Vite together with hot reload
#   target "prod" -> compiled Express serves the built React files on one port

# ---- dev ----
FROM node:20-alpine AS dev
WORKDIR /app
COPY package*.json ./
COPY server/package*.json server/
COPY client/package*.json client/
RUN npm install && npm --prefix server install && npm --prefix client install
COPY . .
EXPOSE 5000 5173
CMD ["npm", "run", "dev"]

# ---- build: compile server and client ----
FROM node:20-alpine AS build
WORKDIR /app
COPY server/package*.json server/
COPY client/package*.json client/
RUN npm --prefix server install && npm --prefix client install
COPY server server
COPY client client
RUN npm --prefix server run build && npm --prefix client run build

# ---- prod: minimal runtime image ----
FROM node:20-alpine AS prod
ENV NODE_ENV=production
WORKDIR /app
COPY server/package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY --from=build /app/server/dist ./dist
COPY --from=build /app/client/dist ./public
USER node
EXPOSE 5000
CMD ["node", "dist/index.js"]
