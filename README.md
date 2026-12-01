# MERN + TypeScript + Docker

The landing page for Velox, a crypto exchange, on a full-stack setup built as **one app image** plus MongoDB:

- **MongoDB** 7 container (Mongoose installed, not connected yet)
- **Express** 4 API in TypeScript (zod, helmet, cors and morgan installed, not used yet)
- **React** 18 + Vite client in TypeScript, styled with Tailwind CSS 4 and [Aceternity UI](https://ui.aceternity.com) (components in `client/src/components/ui`)
- **One Dockerfile** with two targets: `dev` (hot reload) and `prod` (Express serves the built React app)

## Structure

```
.
├── Dockerfile                # single image: targets dev, build, prod
├── docker-compose.yml        # dev: app + mongo
├── docker-compose.prod.yml   # prod: app + mongo
├── .env.example
├── server/                   # Express API
│   └── src/ (config, middleware, models, routes, app.ts, index.ts)
└── client/                   # React + Vite app
    └── src/
```

## Run in development

```bash
docker compose up --build
```

- Client (Vite, hot reload): http://localhost:5173
- API: http://localhost:5000/api/health

Both Express and Vite run inside the single `app` container. Vite proxies `/api` to Express.

## Run in production mode

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

Everything is served from http://localhost:8080: the React app and the API (`/api/...`) share one origin and one port.

## API

| Method | Path        | Response             |
|--------|-------------|----------------------|
| GET    | /api/health | `{ "status": "ok" }` |

## Without Docker

```bash
npm run install:all     # installs root, server and client dependencies
cp server/.env.example server/.env
npm run dev             # runs server and client together
```

## Notes

- MongoDB stays a separate container (it is a database, not part of your app image).
- After adding a dependency to any `package.json`, rebuild with `docker compose up --build`.
- Run `npm install` in each folder once to create lockfiles, then switch the Dockerfile's `npm install` to `npm ci`.
- Add authentication to MongoDB before deploying publicly.
