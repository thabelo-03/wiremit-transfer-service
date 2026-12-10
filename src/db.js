const { Pool } = require('pg');

/** Creates a PostgreSQL connection pool from { host, port, user, password, database }. */
function createPool(dbConfig) {
  return new Pool({
    ...dbConfig,
    max: 10,
    connectionTimeoutMillis: 5000,
  });
}

module.exports = { createPool };
