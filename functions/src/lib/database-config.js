// Pool sizing for the nextApp function. A 2nd gen function instance handles up
// to 80 concurrent requests by default (1 CPU), so a few connections are shared
// by many requests; queries are short, so a small cap still keeps Neon's
// connection count low across instances.
// Idle connections are kept for 4 minutes instead of 30 seconds so a quiet
// site reuses its connection instead of paying a new TLS handshake on almost
// every request. It stays under Neon's 5 minute scale-to-zero window so the
// pool normally closes the connection before the database goes idle. (Cloud
// Run throttles CPU between requests, so the idle timer can fire late.)
const POOL = { max: 5, idleTimeoutMillis: 4 * 60 * 1000 };

function databaseConfig(connectionString, production) {
  if (!production) return { connectionString, ssl: false, ...POOL };
  if (!connectionString) throw new Error("Production database configuration is missing");
  let url;
  try { url = new URL(connectionString); } catch { throw new Error("Production database configuration is invalid"); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
    throw new Error("Production database configuration is invalid");
  }
  // pg connection-string SSL parameters replace the explicit ssl object.
  // Reject unsafe/custom certificate modes instead of quietly weakening them.
  const mode = url.searchParams.get("sslmode");
  const flag = url.searchParams.get("ssl");
  if ((mode && !["require", "verify-ca", "verify-full"].includes(mode)) ||
      (flag && !["true", "1"].includes(flag)) ||
      ["sslcert", "sslkey", "sslrootcert", "uselibpqcompat"].some(key => url.searchParams.has(key))) {
    throw new Error("Production database TLS configuration requires review");
  }
  url.searchParams.delete("sslmode");
  url.searchParams.delete("ssl");
  return {
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: true },
    ...POOL,
  };
}
module.exports = { databaseConfig, POOL };
