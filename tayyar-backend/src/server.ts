import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import cors from "cors";
import crypto from "crypto";
import express from "express";
import rateLimit from "express-rate-limit";
import { execute, subscribe } from "graphql";
import { useServer } from "graphql-ws/lib/use/ws";
import helmet from "helmet";
import http from "http";
import path from "path";
import { SubscriptionServer } from "subscriptions-transport-ws";
import { WebSocketServer } from "ws";
import { buildHttpContext, buildWsContext, GraphQLContext } from "./auth/context";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { connectDatabase, disconnectDatabase } from "./db/connection";
import { ensureConfiguration } from "./graphql/resolvers/helpers";
import { createExecutableSchema } from "./graphql/schema";
import { createDepthLimitRule, formatGraphQLError } from "./graphql/security";
import { closePubSub, getPubSub } from "./pubsub";
import { restRouter } from "./routes/rest";

export async function startServer() {
  await connectDatabase();
  await ensureConfiguration();
  getPubSub();

  const app = express();
  const httpServer = http.createServer(app);
  httpServer.requestTimeout = 30_000;
  httpServer.headersTimeout = 35_000;
  httpServer.keepAliveTimeout = 65_000;

  const schema = createExecutableSchema();

  const wsServerGraphqlWs = new WebSocketServer({
    noServer: true,
    maxPayload: 1024 * 1024,
  });
  const wsServerLegacy = new WebSocketServer({
    noServer: true,
    maxPayload: 1024 * 1024,
  });

  const graphqlWsCleanup = useServer(
    {
      schema,
      context: async (ctx) =>
        buildWsContext((ctx.connectionParams ?? {}) as Record<string, unknown>),
    },
    wsServerGraphqlWs,
  );

  const legacySubServer = SubscriptionServer.create(
    {
      schema,
      execute,
      subscribe,
      onConnect: (connectionParams: Record<string, unknown>) =>
        buildWsContext(connectionParams ?? {}),
    },
    wsServerLegacy,
  );

  httpServer.on("upgrade", (req, socket, head) => {
    const pathname = new URL(req.url || "/", "http://localhost").pathname;
    if (pathname !== "/graphql") {
      socket.destroy();
      return;
    }
    const protocolHeader = String(req.headers["sec-websocket-protocol"] || "");
    if (protocolHeader.includes("graphql-transport-ws")) {
      wsServerGraphqlWs.handleUpgrade(req, socket, head, (ws) => {
        wsServerGraphqlWs.emit("connection", ws, req);
      });
    } else {
      wsServerLegacy.handleUpgrade(req, socket, head, (ws) => {
        wsServerLegacy.emit("connection", ws, req);
      });
    }
  });

  const apollo = new ApolloServer<GraphQLContext>({
    schema,
    introspection: env.NODE_ENV !== "production",
    validationRules: [createDepthLimitRule(10)],
    formatError: formatGraphQLError,
    plugins: [
      ApolloServerPluginDrainHttpServer({ httpServer }),
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await graphqlWsCleanup.dispose();
              legacySubServer.close();
            },
          };
        },
      },
    ],
  });

  await apollo.start();

  const corsOrigins =
    env.CORS_ORIGINS === "*"
      ? true
      : env.CORS_ORIGINS.split(",")
          .map((o) => o.trim())
          .filter(Boolean);

  app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
    }),
  );

  app.use((req, res, next) => {
    const incomingId = req.headers["x-request-id"];
    const requestId =
      typeof incomingId === "string" && incomingId.trim().length > 0 && incomingId.length <= 64
        ? incomingId.trim()
        : crypto.randomUUID();
    res.setHeader("X-Request-Id", requestId);

    const start = process.hrtime.bigint();
    res.on("finish", () => {
      if (req.path === "/health" || req.path === "/ready") return;
      const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
      const meta = {
        requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(1)),
      };
      if (res.statusCode >= 500) {
        logger.error("HTTP request failed", meta);
      } else if (res.statusCode >= 400 || durationMs >= 500) {
        logger.warn("HTTP slow or rejected request", meta);
      }
    });
    next();
  });

  app.use(
    rateLimit({
      windowMs: 60_000,
      max: 600,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  const authRateLimiter = rateLimit({
    windowMs: 15 * 60_000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      errors: [
        {
          message: "Too many authentication attempts. Please try again later.",
          extensions: { code: "TOO_MANY_REQUESTS" },
        },
      ],
    },
    skip: (req) => {
      if (req.method !== "POST") return true;
      const body = req.body as { query?: unknown; operationName?: unknown } | undefined;
      const queryText = typeof body?.query === "string" ? body.query : "";
      const opName = typeof body?.operationName === "string" ? body.operationName : "";
      return !/\b(login|ownerLogin|riderLogin|emailOtp|sendOtp|resetPassword|forgotPassword|verifyOtp|register|createUser|createStaff|createVendor)\b/i.test(
        `${opName}\n${queryText}`,
      );
    },
  });

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));
  app.use("/seed", express.static(path.resolve(process.cwd(), "public/seed")));
  app.use("/", restRouter);

  app.use(
    "/graphql",
    authRateLimiter,
    expressMiddleware(apollo, {
      context: async ({ req }) => buildHttpContext(req),
    }),
  );

  await new Promise<void>((resolve) => {
    httpServer.listen(env.PORT, resolve);
  });

  logger.info("Tayyar Backend started", {
    port: env.PORT,
    env: env.NODE_ENV,
    graphqlUrl: `http://localhost:${env.PORT}/graphql`,
  });

  const shutdown = async () => {
    logger.info("Shutting down Tayyar Backend gracefully...");
    const forceTimer = setTimeout(() => process.exit(0), 10_000);
    forceTimer.unref();
    await apollo.stop();
    await closePubSub();
    await disconnectDatabase();
    httpServer.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  return { app, httpServer, apollo };
}

if (require.main === module) {
  startServer().catch((err) => {
    logger.error("Failed to start server", {
      error: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  });
}
