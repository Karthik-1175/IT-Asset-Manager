const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = require('./app');
const pool = require('./db');
const assetService = require('./assetService');

const PORT = Number(process.env.PORT) || 5000;

const SAMPLE_ASSETS = [
  {
    asset_tag: 'AST-1001',
    name: 'MacBook Pro 14"',
    category: 'Laptop',
    serial_number: 'SN-MBP14-0001',
    notes: 'M3 Pro, 18GB RAM, 512GB SSD',
  },
  {
    asset_tag: 'AST-1002',
    name: 'Dell UltraSharp 27" Monitor',
    category: 'Monitor',
    serial_number: 'SN-DELL27-0002',
    notes: '4K USB-C Hub Monitor',
  },
  {
    asset_tag: 'AST-1003',
    name: 'ThinkPad X1 Carbon Gen 11',
    category: 'Laptop',
    serial_number: 'SN-TPX1-0003',
    notes: 'Intel i7, 16GB RAM, 512GB SSD',
  },
];

async function seedDefaultAdmin() {
  const [rows] = await pool.query('SELECT COUNT(*) AS count FROM users');
  if (rows[0].count === 0) {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES (?, ?, ?, ?)`,
      ['IT Admin', 'admin@company.com', passwordHash, 'ADMIN']
    );
    console.log('Seeded default IT Admin user (admin@company.com).');
  }
}

async function seedIfEmpty() {
  await seedDefaultAdmin();

  const [rows] = await pool.query('SELECT COUNT(*) AS count FROM assets');
  if (rows[0].count === 0) {
    for (const sample of SAMPLE_ASSETS) {
      await assetService.createAsset(sample);
    }
    console.log(`Seeded ${SAMPLE_ASSETS.length} sample assets.`);
  }
}

async function startServer() {
  try {
    await seedIfEmpty();
    app.listen(PORT, () => {
      console.log(`IT Asset Manager API listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { seedDefaultAdmin, seedIfEmpty, startServer };

// At the very bottom of backend/server.js:
if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;