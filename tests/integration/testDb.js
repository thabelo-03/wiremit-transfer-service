// Helpers for integration tests: they run against a real PostgreSQL database
// called TEST_DB_NAME (default wiremit_test), separate from the dev database.

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const config = require('../../src/config');
const { createPool } = require('../../src/db');

const TEST_DB_NAME = process.env.TEST_DB_NAME || 'wiremit_test';
const SQL_FILES = ['schema.sql', 'seed.sql'];

if (!/^[a-z_][a-z0-9_]*$/.test(TEST_DB_NAME)) {
  throw new Error(`TEST_DB_NAME "${TEST_DB_NAME}" must be a simple lowercase identifier`);
}

/** Drops and recreates the test database, then loads the schema and sample data. */
async function resetTestDatabase() {
  const admin = new Client({ ...config.db, database: 'postgres' });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${TEST_DB_NAME} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${TEST_DB_NAME}`);
  } finally {
    await admin.end();
  }

  const client = new Client({ ...config.db, database: TEST_DB_NAME });
  await client.connect();
  try {
    for (const file of SQL_FILES) {
      const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'db', file), 'utf8');
      await client.query(sql);
    }
  } finally {
    await client.end();
  }
}

function createTestPool() {
  return createPool({ ...config.db, database: TEST_DB_NAME });
}

module.exports = { resetTestDatabase, createTestPool };
