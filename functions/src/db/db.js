const { Pool, types } = require("pg");

// PostgreSQL DATE is a calendar day, not a UTC timestamp.
types.setTypeParser(1082, (value) => value);

const isProd = process.env.NODE_ENV === "production";

if (!isProd) {
  const path = require("path");
  require("dotenv").config({ path: path.resolve(__dirname, "../../../.env.local") });
}

const { databaseConfig } = require("../lib/database-config");

// The pool is built on first use, not at module load. functions/index.js loads
// the posts/work routers at startup, so a missing or rejected DATABASE_URL must
// not stop the whole function (splash, portfolio, music pages). Instead every
// database call rejects with databaseConfig's sanitized error and the DB routes
// return their normal error response. The TLS checks themselves are unchanged.
let pool = null;
function getPool() {
  if (!pool) {
    pool = new Pool(databaseConfig(
      isProd ? process.env.DATABASE_URL : process.env.LOCAL_DATABASE_URL,
      isProd
    ));
    // pg emits errors from idle clients (e.g. the server closing a connection)
    // on the pool; with no listener Node treats that as unhandled and the
    // instance crashes. pg already drops the broken client, so log and go on.
    pool.on("error", (error) => {
      console.error("Idle database client error:", error.message);
    });
  }
  return pool;
}

module.exports = {
  query(...args) {
    try { return getPool().query(...args); } catch (error) { return Promise.reject(error); }
  },
  connect(...args) {
    try { return getPool().connect(...args); } catch (error) { return Promise.reject(error); }
  },
  end() {
    return pool ? pool.end() : Promise.resolve();
  },
};
