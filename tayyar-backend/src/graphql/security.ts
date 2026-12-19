import type { GraphQLFormattedError, ValidationContext, ASTVisitor } from "graphql";
import { GraphQLError, Kind } from "graphql";
import { env } from "../config/env";
import { logger } from "../config/logger";

const SAFE_ERROR_CODES = new Set([
  "BAD_USER_INPUT",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "TOKEN_EXPIRED",
  "INVALID_TOKEN",
  "GRAPHQL_VALIDATION_FAILED",
  "GRAPHQL_PARSE_FAILED",
]);

export function createDepthLimitRule(maxDepth = 10) {
  return function DepthLimitRule(context: ValidationContext): ASTVisitor {
    const fragments = new Map<
      string,
      ReturnType<ValidationContext["getDocument"]>["definitions"][number]
    >();
    for (const def of context.getDocument().definitions) {
      if (def.kind === Kind.FRAGMENT_DEFINITION) {
        fragments.set(def.name.value, def);
      }
    }

    const measureDepth = (
      selectionSet: { selections: readonly unknown[] } | undefined,
      depth: number,
      visited: Set<string>,
    ): number => {
      if (!selectionSet) return depth;
      if (depth > maxDepth) return depth;
      let deepest = depth;
      for (const sel of selectionSet.selections as Array<{
        kind: string;
        name?: { value: string };
        selectionSet?: { selections: readonly unknown[] };
      }>) {
        if (sel.kind === Kind.FIELD && sel.selectionSet) {
          const d = measureDepth(sel.selectionSet, depth + 1, visited);
          if (d > deepest) deepest = d;
        } else if (sel.kind === Kind.INLINE_FRAGMENT && sel.selectionSet) {
          const d = measureDepth(sel.selectionSet, depth, visited);
          if (d > deepest) deepest = d;
        } else if (sel.kind === Kind.FRAGMENT_SPREAD && sel.name) {
          const fragName = sel.name.value;
          if (!visited.has(fragName)) {
            const frag = fragments.get(fragName) as
              { selectionSet?: { selections: readonly unknown[] } } | undefined;
            if (frag?.selectionSet) {
              const nextVisited = new Set(visited);
              nextVisited.add(fragName);
              const d = measureDepth(frag.selectionSet, depth, nextVisited);
              if (d > deepest) deepest = d;
            }
          }
        }
      }
      return deepest;
    };

    return {
      OperationDefinition(node) {
        const depth = measureDepth(node.selectionSet, 0, new Set());
        if (depth > maxDepth) {
          context.reportError(
            new GraphQLError(`Query exceeds maximum allowed depth of ${maxDepth} (got ${depth})`, {
              nodes: node,
              extensions: { code: "GRAPHQL_VALIDATION_FAILED" },
            }),
          );
        }
      },
    };
  };
}

export function formatGraphQLError(
  formattedError: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const code = String(formattedError.extensions?.code ?? "INTERNAL_SERVER_ERROR");
  if (!SAFE_ERROR_CODES.has(code)) {
    logger.error("GraphQL execution error", {
      code,
      message: formattedError.message,
      path: formattedError.path,
      detail: error instanceof Error ? error.message : String(error),
    });
    if (env.NODE_ENV === "production") {
      return {
        message: "Internal server error",
        path: formattedError.path,
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      };
    }
  }
  return formattedError;
}
