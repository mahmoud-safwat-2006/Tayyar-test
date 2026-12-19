import {
  buildASTSchema,
  concatAST,
  DocumentNode,
  extendSchema,
  GraphQLObjectType,
  GraphQLScalarType,
  GraphQLSchema,
  isObjectType,
  isScalarType,
  Kind,
  parse,
} from "graphql";
import { resolvers } from "./resolvers";
import { typeDefs } from "./typeDefs";

type ResolverFn = (
  parent: unknown,
  args: Record<string, unknown>,
  context: unknown,
  info: unknown,
) => unknown;

export function createExecutableSchema(): GraphQLSchema {
  const docs: DocumentNode[] = typeDefs.map((td) =>
    typeof td === "string" ? parse(td) : (td as DocumentNode),
  );
  const merged = concatAST(docs);
  const baseDefs = merged.definitions.filter((d) => !d.kind.endsWith("Extension"));
  const extDefs = merged.definitions.filter((d) => d.kind.endsWith("Extension"));

  let schema = buildASTSchema(
    { kind: Kind.DOCUMENT, definitions: baseDefs },
    { assumeValidSDL: true },
  );

  if (extDefs.length > 0) {
    schema = extendSchema(
      schema,
      { kind: Kind.DOCUMENT, definitions: extDefs },
      { assumeValidSDL: true },
    );
  }

  const jsonScalar = schema.getType("JSON");
  if (jsonScalar && isScalarType(jsonScalar) && resolvers.JSON) {
    const src = resolvers.JSON as GraphQLScalarType;
    jsonScalar.serialize = src.serialize;
    jsonScalar.parseValue = src.parseValue;
    jsonScalar.parseLiteral = src.parseLiteral;
  }

  const bindObjectFields = (
    typeObj: GraphQLObjectType | null | undefined,
    map: Record<string, ResolverFn>,
  ) => {
    if (!typeObj) return;
    const fields = typeObj.getFields();
    for (const [name, fn] of Object.entries(map)) {
      if (fields[name]) {
        fields[name].resolve = fn as never;
      }
    }
  };

  bindObjectFields(schema.getQueryType(), resolvers.Query as unknown as Record<string, ResolverFn>);
  bindObjectFields(
    schema.getMutationType(),
    resolvers.Mutation as unknown as Record<string, ResolverFn>,
  );

  const subType = schema.getSubscriptionType();
  if (subType) {
    const fields = subType.getFields();
    for (const [name, entry] of Object.entries(
      resolvers.Subscription as Record<string, { subscribe?: unknown; resolve?: ResolverFn }>,
    )) {
      if (fields[name]) {
        if (entry.subscribe) fields[name].subscribe = entry.subscribe as never;
        fields[name].resolve = (entry.resolve ??
          ((payload: Record<string, unknown>) =>
            payload && name in payload ? payload[name] : payload)) as never;
      }
    }
  }

  const customTypes: Array<[string, Record<string, ResolverFn>]> = [
    ["User", resolvers.User as unknown as Record<string, ResolverFn>],
    ["Restaurant", resolvers.Restaurant as unknown as Record<string, ResolverFn>],
    ["Order", resolvers.Order as unknown as Record<string, ResolverFn>],
  ];

  for (const [typeName, fieldMap] of customTypes) {
    const t = schema.getType(typeName);
    if (t && isObjectType(t)) {
      bindObjectFields(t, fieldMap);
    }
  }

  return schema;
}
