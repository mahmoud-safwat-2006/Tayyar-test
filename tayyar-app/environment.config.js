const APP_MODES = {
  MULTI: 'MULTI',
  SINGLE: 'SINGLE'
}

const DEFAULT_GRAPHQL_URL =
  process.env.EXPO_PUBLIC_GRAPHQL_URL || 'http://localhost:8001/graphql'
const DEFAULT_WS_GRAPHQL_URL =
  process.env.EXPO_PUBLIC_WS_GRAPHQL_URL || 'ws://localhost:8001/graphql'
const DEFAULT_REST_URL =
  process.env.EXPO_PUBLIC_SERVER_REST_URL || 'http://localhost:8001/'

const buildEnvEntry = () => ({
  GRAPHQL_URL: DEFAULT_GRAPHQL_URL,
  WS_GRAPHQL_URL: DEFAULT_WS_GRAPHQL_URL,
  SERVER_URL: process.env.EXPO_PUBLIC_SERVER_URL || DEFAULT_GRAPHQL_URL,
  SERVER_REST_URL: DEFAULT_REST_URL,
  CLARITY_ENABLED: process.env.EXPO_PUBLIC_CLARITY_ENABLED === 'true'
})

const MULTI_ENV_CONFIG = {
  development: buildEnvEntry(),
  staging: buildEnvEntry(),
  production: buildEnvEntry()
}

const getSingleVendorConfig = () => {
  const graphqlUrl =
    process.env.EXPO_PUBLIC_SINGLE_VENDOR_GRAPHQL_URL || DEFAULT_GRAPHQL_URL
  const wsGraphqlUrl =
    process.env.EXPO_PUBLIC_SINGLE_VENDOR_WS_GRAPHQL_URL || DEFAULT_WS_GRAPHQL_URL
  const serverRestUrl =
    process.env.EXPO_PUBLIC_SINGLE_VENDOR_REST_URL || DEFAULT_REST_URL

  return {
    GRAPHQL_URL: graphqlUrl,
    WS_GRAPHQL_URL: wsGraphqlUrl,
    SERVER_URL: graphqlUrl,
    SERVER_REST_URL: serverRestUrl,
    CLARITY_ENABLED: process.env.EXPO_PUBLIC_CLARITY_ENABLED === 'true',
    PUBLIC_ACCESS_REQUIRED: true,
    SINGLE_VENDOR_ENABLED:
      process.env.EXPO_PUBLIC_SINGLE_VENDOR_ENABLED === 'true'
  }
}

const normalizeEnvironment = (env) => {
  if (env === 'production' || env === 'staging') return env
  return 'development'
}

const getEnvironmentConfig = (env, mode = APP_MODES.MULTI) => {
  const environment = normalizeEnvironment(env)

  if (mode === APP_MODES.SINGLE) {
    return getSingleVendorConfig()
  }

  return {
    ...MULTI_ENV_CONFIG[environment],
    PUBLIC_ACCESS_REQUIRED: true,
    SINGLE_VENDOR_ENABLED: getSingleVendorConfig().SINGLE_VENDOR_ENABLED
  }
}

module.exports = {
  ENV_CONFIG: MULTI_ENV_CONFIG,
  MULTI_ENV_CONFIG,
  getEnvironmentConfig,
  normalizeEnvironment
}
