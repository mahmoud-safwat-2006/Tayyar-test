import { PubSub } from "graphql-subscriptions";
import { RedisPubSub } from "graphql-redis-subscriptions";
import Redis, { type RedisOptions } from "ioredis";
import { env } from "../config/env";
import { logger } from "../config/logger";

export const PUBSUB_EVENTS = {
  PLACE_ORDER: "PLACE_ORDER",
  ORDER_STATUS_CHANGED: "ORDER_STATUS_CHANGED",
  ORDER_UPDATED: "ORDER_UPDATED",
  ORDER_TRACKING: "ORDER_TRACKING",
  ASSIGN_RIDER: "ASSIGN_RIDER",
  ZONE_ORDERS: "ZONE_ORDERS",
  DISPATCHER_UPDATE: "DISPATCHER_UPDATE",
  RIDER_LOCATION: "RIDER_LOCATION",
  RIDER_UPDATED: "RIDER_UPDATED",
  NEW_MESSAGE: "NEW_MESSAGE",
  PAYMENT_SUCCESS: "PAYMENT_SUCCESS",
} as const;

export interface PubSubEngineLike {
  publish(triggerName: string, payload: unknown): Promise<void>;
  asyncIterator<T = unknown>(triggers: string | string[]): AsyncIterator<T>;
}

type RedisPubSubOptions = NonNullable<ConstructorParameters<typeof RedisPubSub>[0]>;

let pubsubInstance: PubSubEngineLike | null = null;
let redisClients: Redis[] = [];

export function getPubSub(): PubSubEngineLike {
  if (pubsubInstance) return pubsubInstance;

  if (env.REDIS_URL) {
    const isTls = env.REDIS_URL.startsWith("rediss://");
    const options: RedisOptions = {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      retryStrategy: (times) => Math.min(times * 200, 3000),
      ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
    };

    const publisher = new Redis(env.REDIS_URL, options);
    const subscriber = new Redis(env.REDIS_URL, options);

    publisher.on("error", (err) => logger.warn("Redis publisher error", { error: err.message }));
    subscriber.on("error", (err) => logger.warn("Redis subscriber error", { error: err.message }));

    redisClients = [publisher, subscriber];
    pubsubInstance = new RedisPubSub({
      publisher: publisher as unknown as RedisPubSubOptions["publisher"],
      subscriber: subscriber as unknown as RedisPubSubOptions["subscriber"],
    }) as unknown as PubSubEngineLike;
    logger.info("PubSub initialized with Redis");
    return pubsubInstance;
  }

  pubsubInstance = new PubSub() as unknown as PubSubEngineLike;
  logger.info("PubSub initialized in-memory (single instance)");
  return pubsubInstance;
}

export async function closePubSub(): Promise<void> {
  await Promise.all(
    redisClients.map(async (client) => {
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    }),
  );
  redisClients = [];
  pubsubInstance = null;
}
