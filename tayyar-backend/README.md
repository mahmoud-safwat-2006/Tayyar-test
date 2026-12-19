# Tayyar Unified Backend (`tayyar-backend`)

Production-grade **GraphQL + Real-Time WebSocket + REST** backend powering all six Tayyar applications across **Multi-Vendor** and **Single-Vendor** delivery modes:

- `tayyar-app` (Customer Mobile)
- `tayyar-rider` (Courier Mobile)
- `tayyar-store` (Merchant Tablet / Mobile)
- `tayyar-web` (Customer Web Storefront)
- `tayyar-admin` (Multi-Vendor Admin Portal)
- `tayyar-singlevendor-admin` (Single-Vendor Admin Portal)

## Architecture & Tech Stack

- **Runtime & Language:** Node.js >= 20, TypeScript 5.7 (strict)
- **API & Real-Time:** Express 4, Apollo Server 4, Dual WebSocket Subscriptions (`graphql-ws` + legacy `subscriptions-transport-ws`)
- **Database & PubSub:** MongoDB Atlas via Mongoose 8, Redis PubSub (`ioredis` + `graphql-redis-subscriptions`) with automatic in-memory fallback
- **Validation & Quality:** Zod environment schema, Vitest unit & security tests, ESLint + Prettier

## Security Controls

- **Authentication & Handshake:** Short-lived JWT access tokens + refresh tokens (`bcryptjs` hashing) + signed public app handshake (`metricsGeneral`)
- **RBAC & IDOR Protection:** Role-based guards (`customer`, `rider`, `store`, `vendor`, `admin`, `staff`) and strict ownership checks (`assertOrderAccess`, rider/store earnings isolation, review ownership)
- **GraphQL & Query Hardening:** AST query depth limit (`maxDepth = 10`), production error masking (`formatGraphQLError`), ReDoS / regex injection sanitization (`escapeRegex`)
- **Network & Abuse Defense:** Helmet headers, CORS allowlisting, general API rate limiter (`600 req/min`), strict Auth/OTP brute-force limiter (`40 req/15min`), HTTP request/header timeouts, 1 MB WebSocket `maxPayload`, and `X-Request-Id` correlation headers

## Endpoints

| Protocol / Method | Path                         | Purpose                                                         |
| ----------------- | ---------------------------- | --------------------------------------------------------------- |
| `POST` / `GET`    | `/graphql`                   | GraphQL API (Apollo Sandbox enabled outside production)         |
| `WS`              | `/graphql`                   | Real-time Subscriptions (`graphql-transport-ws` & `graphql-ws`) |
| `GET`             | `/health`                    | Liveness & MongoDB connection check                             |
| `GET`             | `/ready`                     | Readiness probe (`503` if DB disconnected)                      |
| `GET` / `POST`    | `/paypal`, `/stripe/account` | Payment gateway REST callbacks                                  |

## Local Development & Quality Gates

```bash
npm install
npm run seed
npm run dev
```

```bash
npm run format
npm run typecheck
npm run lint
npm test
npm run build
```
