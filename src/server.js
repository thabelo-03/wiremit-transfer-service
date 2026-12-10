const config = require('./config');
const { createPool } = require('./db');
const { createApp } = require('./app');

const db = createPool(config.db);
const app = createApp({ db });

const server = app.listen(config.port, () => {
  console.log(`Wiremit transfers API listening on port ${config.port}`);
});

// Close connections cleanly when Docker stops the container.
function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(() => db.end().then(() => process.exit(0)));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
