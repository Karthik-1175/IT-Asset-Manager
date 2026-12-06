const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const pool = require('./db');
const assetService = require('./assetService');
const authMiddleware = require('./authMiddleware');

const { AppError } = assetService;

const app = express();

app.use(cors());
app.use(express.json());

/**
 * Wrap async route handlers so rejected promises forward to the central error handler.
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Auth endpoints
app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : '';
    const password = req.body?.password ? String(req.body.password) : '';

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    const [rows] = await pool.query(
      'SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      throw new AppError('Invalid email or password', 401);
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      throw new AppError('Invalid email or password', 401);
    }

    if (user.role !== 'ADMIN') {
      throw new AppError('Admin access required', 403);
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET is not configured');
    }

    const payload = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, secret, { expiresIn: '8h' });

    res.json({
      token,
      user: payload,
    });
  })
);

app.get(
  '/api/auth/me',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0) {
      throw new AppError('Authenticated user no longer exists', 401);
    }

    res.json({ user: rows[0] });
  })
);

app.all('/api/auth/register', (_req, res) => {
  res.status(403).json({
    error: 'Public registration is disabled. Contact IT Administration.',
  });
});

// Protect all /api/assets routes
app.use('/api/assets', authMiddleware);

app.get(
  '/api/assets',
  asyncHandler(async (req, res) => {
    const assets = await assetService.getAllAssets({
      status: req.query.status,
      search: req.query.search,
    });
    res.json(assets);
  })
);

app.get(
  '/api/assets/:id',
  asyncHandler(async (req, res) => {
    const asset = await assetService.getAssetById(req.params.id);
    const history = await assetService.getAssetHistory(req.params.id);
    res.json({ ...asset, history });
  })
);

app.post(
  '/api/assets',
  asyncHandler(async (req, res) => {
    const asset = await assetService.createAsset(req.body);
    res.status(201).json(asset);
  })
);

app.put(
  '/api/assets/:id',
  asyncHandler(async (req, res) => {
    const asset = await assetService.updateAsset(req.params.id, req.body);
    res.json(asset);
  })
);

app.post(
  '/api/assets/:id/assign',
  asyncHandler(async (req, res) => {
    const asset = await assetService.assignAsset(req.params.id, req.body);
    res.json(asset);
  })
);

app.post(
  '/api/assets/:id/return',
  asyncHandler(async (req, res) => {
    const asset = await assetService.returnAsset(req.params.id, req.body);
    res.json(asset);
  })
);

app.post(
  '/api/assets/:id/repair',
  asyncHandler(async (req, res) => {
    const asset = await assetService.sendToRepair(req.params.id, req.body);
    res.json(asset);
  })
);

app.post(
  '/api/assets/:id/complete-repair',
  asyncHandler(async (req, res) => {
    const asset = await assetService.completeRepair(req.params.id, req.body);
    res.json(asset);
  })
);

app.post(
  '/api/assets/:id/retire',
  asyncHandler(async (req, res) => {
    const asset = await assetService.retireAsset(req.params.id, req.body);
    res.json(asset);
  })
);

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
});

app.use((err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 ? 'Internal server error' : err.message || 'Request failed';
  if (statusCode >= 500) {
    console.error(err);
  }
  res.status(statusCode).json({ error: message });
});

module.exports = app;
