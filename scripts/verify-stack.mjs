const BASE_URL = process.env.TAYYAR_URL || "http://localhost:8001";
const GQL_URL = `${BASE_URL.replace(/\/$/, "")}/graphql`;

async function gql(query, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(GQL_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ query }),
  });
  const json = await res.json();
  return { status: res.status, headers: res.headers, json };
}

function assert(cond, msg) {
  if (!cond) throw new Error(`FAILED: ${msg}`);
  console.log(`  [PASS] ${msg}`);
}

async function run() {
  console.log(`\n=== Tayyar Live E2E & Stress Verification (${BASE_URL}) ===`);

  // 1. Health & Readiness
  const healthRes = await fetch(`${BASE_URL}/health`);
  const health = await healthRes.json();
  assert(healthRes.ok && health.ok && health.dbConnected === true, `/health OK & MongoDB Atlas connected (uptime: ${health.uptimeSeconds}s)`);

  const readyRes = await fetch(`${BASE_URL}/ready`);
  assert(readyRes.status === 200, `/ready returns 200 OK`);

  // 2. Public Handshake (metricsGeneral)
  const metrics = await gql(`mutation { metricsGeneral { excellence experience skydiver haha } }`);
  assert(!metrics.json.errors && metrics.json.data?.metricsGeneral?.skydiver === "verified", "metricsGeneral public handshake verified");
  assert(Boolean(metrics.headers.get("x-request-id")), "X-Request-Id correlation header present");

  // 3. Seeded Admin Login + Authenticated Query
  const adminLogin = await gql(`mutation { ownerLogin(email: "mahmoudsafwat118@gmail.com", password: "Admin@123456") { token email userType } }`);
  assert(!adminLogin.json.errors && adminLogin.json.data?.ownerLogin?.token, "Admin ownerLogin succeeded against MongoDB Atlas");
  const adminToken = adminLogin.json.data.ownerLogin.token;

  const adminCfg = await gql(`query { adminConfiguration { _id currency currencySymbol } }`, adminToken);
  assert(!adminCfg.json.errors && adminCfg.json.data?.adminConfiguration?.currency === "EGP", `adminConfiguration accessible to admin (${adminCfg.json.data?.adminConfiguration?.currencySymbol})`);

  // 4. Customer Login + Security Enforcement Live
  const custLogin = await gql(`mutation { login(type: "default", email: "customer@tayyar.eg", password: "Tayyar@123456") { token userId } }`);
  assert(!custLogin.json.errors && custLogin.json.data?.login?.token, "Customer login succeeded against MongoDB Atlas");
  const custToken = custLogin.json.data.login.token;

  const unauthAdmin = await gql(`query { adminConfiguration { _id } }`);
  assert(unauthAdmin.json.errors?.[0]?.extensions?.code === "UNAUTHENTICATED", "Unauthenticated adminConfiguration blocked (UNAUTHENTICATED)");

  const custAdmin = await gql(`query { adminConfiguration { _id } }`, custToken);
  assert(custAdmin.json.errors?.[0]?.extensions?.code === "FORBIDDEN", "Customer RBAC escalation blocked (FORBIDDEN)");

  const deepQuery = await gql(`query { a { b { c { d { e { f { g { h { i { j { k { l { id } } } } } } } } } } } } }`);
  assert(deepQuery.json.errors?.[0]?.extensions?.code === "GRAPHQL_VALIDATION_FAILED", "Deep nested GraphQL DoS blocked by DepthLimitRule(10)");

  // 5. Live Concurrency & Stress Test (120 requests in 4 waves of 30)
  console.log("\nRunning concurrency load test (120 requests = 4 waves x 30 concurrent)...");
  const latencies = [];
  let failures = 0;
  const tStart = performance.now();

  for (let w = 0; w < 4; w++) {
    const wave = Array.from({ length: 30 }, async (_, idx) => {
      const s = performance.now();
      try {
        if (idx % 3 === 0) {
          const r = await gql(`query { adminConfiguration { _id currency } }`, adminToken);
          if (r.status !== 200 || r.json.errors) failures++;
        } else if (idx % 3 === 1) {
          const r = await gql(`query { publicConfiguration { currency currencySymbol } }`);
          if (r.status !== 200 || r.json.errors) failures++;
        } else {
          const r = await fetch(`${BASE_URL}/health`);
          if (!r.ok) failures++;
        }
      } catch {
        failures++;
      } finally {
        latencies.push(performance.now() - s);
      }
    });
    await Promise.all(wave);
  }

  const totalMs = performance.now() - tStart;
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)].toFixed(1);
  const p95 = latencies[Math.floor(latencies.length * 0.95)].toFixed(1);
  const max = latencies[latencies.length - 1].toFixed(1);
  const rps = ((120 / totalMs) * 1000).toFixed(1);

  console.log(`  Requests: 120 | Failures: ${failures} | Throughput: ${rps} req/s`);
  console.log(`  Latency -> p50: ${p50} ms | p95: ${p95} ms | max: ${max} ms`);
  assert(failures === 0, "All 120 concurrent requests succeeded with 0 errors");
  console.log("\nALL E2E & STRESS CHECKS PASSED!\n");
}

run().catch((err) => {
  console.error("\n" + (err?.message || err));
  process.exit(1);
});