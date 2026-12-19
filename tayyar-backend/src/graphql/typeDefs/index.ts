import { authUserTypeDefs } from "./authUser";
import { catalogStoreTypeDefs } from "./catalogStore";
import { ordersTrackingTypeDefs } from "./ordersTracking";
import { scalarsEnumsTypeDefs } from "./scalarsEnums";

const rootTypeDefs = /* GraphQL */ `
  type Query {
    _empty: String
  }

  type Mutation {
    _empty: String
  }

  type Subscription {
    _empty: String
  }
`;

export const typeDefs = [
  rootTypeDefs,
  scalarsEnumsTypeDefs,
  authUserTypeDefs,
  catalogStoreTypeDefs,
  ordersTrackingTypeDefs,
];
