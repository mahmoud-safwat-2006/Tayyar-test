import { graphql, parse, validate } from "graphql";
import { describe, expect, it } from "vitest";
import { buildWsContext } from "../auth/context";
import {
  generateOtpCode,
  hashPassword,
  signAccessToken,
  signPublicAccessToken,
  verifyAccessToken,
  verifyPassword,
  verifyPublicAccessToken,
} from "../auth/jwt";
import { escapeRegex } from "../graphql/resolvers/helpers";
import { createExecutableSchema } from "../graphql/schema";
import { createDepthLimitRule, formatGraphQLError } from "../graphql/security";
import {
  calculateDeliveryFee,
  haversineDistanceKm,
  isPointInPolygon,
} from "../services/geo.service";

describe("Tayyar Backend Core", () => {
  it("builds executable GraphQL schema with all queries/mutations/subscriptions and serves metricsGeneral", async () => {
    const schema = createExecutableSchema();
    const queryFields = Object.keys(schema.getQueryType()?.getFields() ?? {});
    const mutationFields = Object.keys(schema.getMutationType()?.getFields() ?? {});
    const subFields = Object.keys(schema.getSubscriptionType()?.getFields() ?? {});

    expect(queryFields.length).toBeGreaterThan(80);
    expect(mutationFields.length).toBeGreaterThan(80);
    expect(subFields.length).toBeGreaterThanOrEqual(11);

    const ctx = buildWsContext({ "x-platform": "vitest" });
    const res = await graphql({
      schema,
      contextValue: ctx,
      source: `mutation { metricsGeneral { excellence experience hehe skydiver rider haha huhu } }`,
    });
    expect(res.errors).toBeUndefined();
    const data = res.data as {
      metricsGeneral: {
        excellence: string;
        experience: string;
        hehe: string;
        skydiver: string;
        haha: string;
      };
    };
    expect(data.metricsGeneral.hehe).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(data.metricsGeneral.skydiver).toBe("verified");
    expect(data.metricsGeneral.haha).toBe("egp");
    const pubPayload = verifyPublicAccessToken(
      data.metricsGeneral.experience,
      data.metricsGeneral.excellence,
      "vitest",
    );
    expect(pubPayload.scope).toBe("public");
  });

  it("hashes passwords and signs/verifies JWT and public access tokens", async () => {
    const hash = await hashPassword("Tayyar@2026");
    expect(await verifyPassword("Tayyar@2026", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);

    const { token } = signAccessToken({
      sub: "507f1f77bcf86cd799439011",
      role: "customer",
      userType: "CUSTOMER",
      email: "test@tayyar.eg",
    });
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe("507f1f77bcf86cd799439011");
    expect(decoded.role).toBe("customer");

    const pub = signPublicAccessToken("nonce-123", "vitest");
    const verifiedPub = verifyPublicAccessToken(pub.token, "nonce-123", "vitest");
    expect(verifiedPub.scope).toBe("public");
    expect(generateOtpCode(6)).toHaveLength(6);
  });

  it("calculates Mansoura haversine distance, polygon geofencing, and delivery fees accurately", () => {
    const km = haversineDistanceKm(31.0409, 31.3785, 31.0442, 31.3895);
    expect(km).toBeGreaterThan(0.5);
    expect(km).toBeLessThan(3);

    const mansouraRing = [
      [
        [31.34, 31.01],
        [31.42, 31.01],
        [31.42, 31.08],
        [31.34, 31.08],
        [31.34, 31.01],
      ],
    ];
    expect(isPointInPolygon(31.3785, 31.0409, mansouraRing)).toBe(true);
    expect(isPointInPolygon(30.0, 30.0, mansouraRing)).toBe(false);
    expect(calculateDeliveryFee(4, 10, "perKM", 15)).toBe(40);
    expect(calculateDeliveryFee(1, 5, "perKM", 15)).toBe(15);
  });

  it("neutralizes ReDoS regex payloads, blocks overly deep queries, and preserves safe error codes", () => {
    const evil = "(a+)+$^.*?[admin]";
    const escaped = escapeRegex(evil);
    const re = new RegExp(`^${escaped}$`);
    expect(re.test(evil)).toBe(true);
    expect(re.test("aaaaaaaaaaaaaaaa")).toBe(false);

    const schema = createExecutableSchema();
    const deepDoc = parse(
      "{ a { b { c { d { e { f { g { h { i { j { k { l { id } } } } } } } } } } } } }",
    );
    const depthErrors = validate(schema, deepDoc, [createDepthLimitRule(10)]);
    expect(depthErrors.length).toBeGreaterThan(0);
    expect(depthErrors[0].message).toContain("exceeds maximum allowed depth of 10");

    const shallowDoc = parse("{ a { b { c { id } } } }");
    expect(validate(schema, shallowDoc, [createDepthLimitRule(10)])).toHaveLength(0);

    const forbidden = formatGraphQLError(
      { message: "Forbidden", extensions: { code: "FORBIDDEN" } },
      new Error("Forbidden"),
    );
    expect(forbidden.extensions?.code).toBe("FORBIDDEN");
  });

  it("enforces RBAC and IDOR protections on protected GraphQL resolvers", async () => {
    const schema = createExecutableSchema();

    const unauthRes = await graphql({
      schema,
      contextValue: buildWsContext({}),
      source: `query { adminConfiguration { __typename } }`,
    });
    expect(unauthRes.errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");

    const customerToken = signAccessToken({
      sub: "507f1f77bcf86cd799439011",
      role: "customer",
      userType: "CUSTOMER",
      email: "c@tayyar.eg",
    }).token;
    const customerAdminRes = await graphql({
      schema,
      contextValue: buildWsContext({ authorization: `Bearer ${customerToken}` }),
      source: `query { adminConfiguration { __typename } }`,
    });
    expect(customerAdminRes.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");

    const riderToken = signAccessToken({
      sub: "507f1f77bcf86cd799439012",
      role: "rider",
      userType: "RIDER",
      email: "r@tayyar.eg",
    }).token;
    const auditLogsRes = await graphql({
      schema,
      contextValue: buildWsContext({ authorization: `Bearer ${riderToken}` }),
      source: `query { auditLogs(page: 1, limit: 10) { __typename } }`,
    });
    expect(auditLogsRes.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");

    const riderIdorRes = await graphql({
      schema,
      contextValue: buildWsContext({ authorization: `Bearer ${riderToken}` }),
      source: `query { riderEarningsGraph(riderId: "507f1f77bcf86cd799439099") { __typename } }`,
    });
    expect(riderIdorRes.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");

    const storeToken = signAccessToken({
      sub: "507f1f77bcf86cd799439013",
      role: "store",
      userType: "STORE",
      email: "s@tayyar.eg",
      restaurantId: "507f1f77bcf86cd799439020",
    }).token;
    const storeIdorRes = await graphql({
      schema,
      contextValue: buildWsContext({ authorization: `Bearer ${storeToken}` }),
      source: `query { storeEarningsGraph(storeId: "507f1f77bcf86cd799439088") { __typename } }`,
    });
    expect(storeIdorRes.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });
});
