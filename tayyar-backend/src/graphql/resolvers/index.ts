import GraphQLJSON from "graphql-type-json";
import { adminConfigResolvers } from "./adminConfig";
import { authUserResolvers } from "./authUser";
import { catalogStoreResolvers } from "./catalogStore";
import { ordersTrackingResolvers } from "./ordersTracking";
import { subscriptionResolvers } from "./subscriptions";

export const resolvers = {
  JSON: GraphQLJSON,

  Query: {
    ...authUserResolvers.Query,
    ...catalogStoreResolvers.Query,
    ...ordersTrackingResolvers.Query,
    ...adminConfigResolvers.Query,
  },

  Mutation: {
    ...authUserResolvers.Mutation,
    ...catalogStoreResolvers.Mutation,
    ...ordersTrackingResolvers.Mutation,
    ...adminConfigResolvers.Mutation,
  },

  Subscription: {
    ...subscriptionResolvers.Subscription,
  },

  User: {
    id: (parent: Record<string, unknown>) => String(parent.id ?? parent._id ?? ""),
  },

  Restaurant: {
    id: (parent: Record<string, unknown>) => String(parent.id ?? parent._id ?? ""),
  },

  Order: {
    id: (parent: Record<string, unknown>) => String(parent.id ?? parent._id ?? ""),
  },
};
