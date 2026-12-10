// Runs once before the integration tests: gives them a fresh database.
const { resetTestDatabase } = require('./testDb');

module.exports = async () => {
  await resetTestDatabase();
};
