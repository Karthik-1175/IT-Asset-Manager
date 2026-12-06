require('dotenv').config();
const app = require('./app');
const { initializeDatabase } = require('./assetService');

const PORT = Number(process.env.PORT) || 5000;

let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = initializeDatabase().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

if (process.env.VERCEL !== '1') {
  ensureInitialized()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize database:', err);
      process.exit(1);
    });
}

module.exports = async (req, res) => {
  await ensureInitialized();
  return app(req, res);
};