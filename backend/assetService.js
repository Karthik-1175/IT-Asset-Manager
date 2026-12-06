const pool = require('./db');

class AppError extends Error {
  /**
   * Custom operational error with an HTTP status code.
   * @param {string} message
   * @param {number} statusCode
   */
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}

/**
 * Parse and validate a positive integer asset ID.
 * @param {string|number} rawId
 * @returns {number}
 */
function parseAssetId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid asset ID', 400);
  }
  return id;
}

/**
 * Execute a callback inside a MySQL transaction, committing on success
 * and rolling back on any error.
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} work
 * @returns {Promise<T>}
 * @template T
 */
async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Insert a lifecycle event into asset_history.
 */
async function insertHistory(
  conn,
  { assetId, action, fromStatus, toStatus, employeeName = null, remarks = null }
) {
  await conn.query(
    `INSERT INTO asset_history (asset_id, action, from_status, to_status, employee_name, remarks)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [assetId, action, fromStatus, toStatus, employeeName, remarks]
  );
}

/**
 * Fetch an asset row using an existing connection (optionally with FOR UPDATE).
 */
async function findAssetOrThrow(conn, id, { lock = false } = {}) {
  const sql = lock
    ? 'SELECT * FROM assets WHERE id = ? FOR UPDATE'
    : 'SELECT * FROM assets WHERE id = ?';
  const [rows] = await conn.query(sql, [id]);
  if (rows.length === 0) {
    throw new AppError(`Asset with id ${id} not found`, 404);
  }
  return rows[0];
}

/**
 * Shared transactional handler for asset status transitions.
 */
async function transitionAsset(
  rawId,
  {
    allowedFrom,
    invalidStatusMessage,
    resolveNextState,
    action,
    defaultRemarks,
    remarks,
  }
) {
  const id = parseAssetId(rawId);

  return withTransaction(async (conn) => {
    const existing = await findAssetOrThrow(conn, id, { lock: true });

    if (!allowedFrom.includes(existing.status)) {
      throw new AppError(
        invalidStatusMessage
          ? invalidStatusMessage(existing.status)
          : `Action ${action} is not allowed when asset status is ${existing.status}`,
        400
      );
    }

    const { toStatus, assignedTo, historyEmployee } = resolveNextState(existing);

    await conn.query(
      'UPDATE assets SET status = ?, assigned_to = ? WHERE id = ?',
      [toStatus, assignedTo, id]
    );

    await insertHistory(conn, {
      assetId: id,
      action,
      fromStatus: existing.status,
      toStatus,
      employeeName: historyEmployee ?? null,
      remarks: remarks ? String(remarks).trim() : defaultRemarks,
    });

    return findAssetOrThrow(conn, id);
  });
}

/**
 * List assets with optional status and search filters.
 */
async function getAllAssets({ status, search } = {}) {
  const conditions = [];
  const params = [];

  if (status && String(status).trim() !== '') {
    conditions.push('status = ?');
    params.push(String(status).trim().toUpperCase());
  }

  if (search && String(search).trim() !== '') {
    const term = `%${String(search).trim()}%`;
    conditions.push(
      '(asset_tag LIKE ? OR name LIKE ? OR category LIKE ? OR serial_number LIKE ? OR assigned_to LIKE ?)'
    );
    params.push(term, term, term, term, term);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT * FROM assets ${whereClause} ORDER BY id DESC`,
    params
  );
  return rows;
}

/**
 * Get a single asset by ID, throwing 404 if it does not exist.
 */
async function getAssetById(rawId) {
  const id = parseAssetId(rawId);
  return findAssetOrThrow(pool, id);
}

/**
 * Get chronological history entries for a given asset ID.
 */
async function getAssetHistory(rawId) {
  const id = parseAssetId(rawId);
  await findAssetOrThrow(pool, id);
  const [rows] = await pool.query(
    'SELECT * FROM asset_history WHERE asset_id = ? ORDER BY id ASC',
    [id]
  );
  return rows;
}

/**
 * Create a new asset (starts as AVAILABLE) and log CREATED in asset_history.
 */
async function createAsset({ asset_tag, name, category, serial_number, notes, remarks } = {}) {
  const trimmedTag = asset_tag ? String(asset_tag).trim() : '';
  const trimmedName = name ? String(name).trim() : '';
  const trimmedCategory = category ? String(category).trim() : '';
  const trimmedSerial = serial_number ? String(serial_number).trim() : '';

  if (!trimmedTag || !trimmedName || !trimmedCategory || !trimmedSerial) {
    throw new AppError(
      'asset_tag, name, category, and serial_number are required',
      400
    );
  }

  return withTransaction(async (conn) => {
    let result;
    try {
      [result] = await conn.query(
        `INSERT INTO assets (asset_tag, name, category, serial_number, status, assigned_to, notes)
         VALUES (?, ?, ?, ?, 'AVAILABLE', NULL, ?)`,
        [trimmedTag, trimmedName, trimmedCategory, trimmedSerial, notes ?? null]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw new AppError(
          'An asset with this asset_tag or serial_number already exists',
          409
        );
      }
      throw err;
    }

    const assetId = result.insertId;
    await insertHistory(conn, {
      assetId,
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'AVAILABLE',
      employeeName: null,
      remarks: remarks ? String(remarks).trim() : 'Asset created',
    });

    return findAssetOrThrow(conn, assetId);
  });
}

/**
 * Update mutable metadata (name, category, notes) on an asset and log UPDATED.
 */
async function updateAsset(rawId, { name, category, notes, remarks } = {}) {
  const id = parseAssetId(rawId);

  return withTransaction(async (conn) => {
    const existing = await findAssetOrThrow(conn, id, { lock: true });

    const nextName =
      name !== undefined ? String(name).trim() : existing.name;
    const nextCategory =
      category !== undefined ? String(category).trim() : existing.category;
    const nextNotes = notes !== undefined ? notes : existing.notes;

    if (!nextName || !nextCategory) {
      throw new AppError('name and category cannot be empty', 400);
    }

    await conn.query(
      'UPDATE assets SET name = ?, category = ?, notes = ? WHERE id = ?',
      [nextName, nextCategory, nextNotes, id]
    );

    await insertHistory(conn, {
      assetId: id,
      action: 'UPDATED',
      fromStatus: existing.status,
      toStatus: existing.status,
      employeeName: existing.assigned_to,
      remarks: remarks ? String(remarks).trim() : 'Asset updated',
    });

    return findAssetOrThrow(conn, id);
  });
}

/**
 * Assign an AVAILABLE or RETURNED asset to an employee.
 */
async function assignAsset(id, { assigned_to, employee_name, remarks } = {}) {
  const assignee = (assigned_to ?? employee_name ?? '').toString().trim();
  if (!assignee) {
    throw new AppError('assigned_to is required to assign an asset', 400);
  }

  return transitionAsset(id, {
    allowedFrom: ['AVAILABLE', 'RETURNED'],
    invalidStatusMessage: (status) =>
      `Cannot assign asset while status is ${status}`,
    resolveNextState: () => ({
      toStatus: 'ASSIGNED',
      assignedTo: assignee,
      historyEmployee: assignee,
    }),
    action: 'ASSIGNED',
    defaultRemarks: `Assigned to ${assignee}`,
    remarks,
  });
}

/**
 * Return an ASSIGNED asset to AVAILABLE (default) or IN_REPAIR.
 */
async function returnAsset(id, { status, target_status, remarks } = {}) {
  const requested = (status ?? target_status ?? 'AVAILABLE')
    .toString()
    .trim()
    .toUpperCase();

  if (requested !== 'AVAILABLE' && requested !== 'IN_REPAIR') {
    throw new AppError(
      'Return status must be either AVAILABLE or IN_REPAIR',
      400
    );
  }

  return transitionAsset(id, {
    allowedFrom: ['ASSIGNED'],
    invalidStatusMessage: (curr) =>
      `Cannot return asset while status is ${curr}; asset must be ASSIGNED`,
    resolveNextState: (existing) => ({
      toStatus: requested,
      assignedTo: null,
      historyEmployee: existing.assigned_to,
    }),
    action: 'RETURNED',
    defaultRemarks:
      requested === 'IN_REPAIR'
        ? 'Asset returned and sent for repair'
        : 'Asset returned to inventory',
    remarks,
  });
}

/**
 * Send an AVAILABLE or RETURNED asset to repair.
 */
async function sendToRepair(id, { remarks } = {}) {
  return transitionAsset(id, {
    allowedFrom: ['AVAILABLE', 'RETURNED'],
    invalidStatusMessage: (status) =>
      `Cannot send asset to repair while status is ${status}`,
    resolveNextState: () => ({
      toStatus: 'IN_REPAIR',
      assignedTo: null,
      historyEmployee: null,
    }),
    action: 'SENT_TO_REPAIR',
    defaultRemarks: 'Asset sent to repair',
    remarks,
  });
}

/**
 * Mark an IN_REPAIR asset as AVAILABLE again.
 */
async function completeRepair(id, { remarks } = {}) {
  return transitionAsset(id, {
    allowedFrom: ['IN_REPAIR'],
    invalidStatusMessage: (status) =>
      `Cannot complete repair while status is ${status}`,
    resolveNextState: () => ({
      toStatus: 'AVAILABLE',
      assignedTo: null,
      historyEmployee: null,
    }),
    action: 'REPAIR_COMPLETED',
    defaultRemarks: 'Repair completed',
    remarks,
  });
}

/**
 * Retire an asset unless it is currently ASSIGNED or already RETIRED.
 */
async function retireAsset(id, { remarks } = {}) {
  return transitionAsset(id, {
    allowedFrom: ['AVAILABLE', 'RETURNED', 'IN_REPAIR'],
    invalidStatusMessage: (status) =>
      `Cannot retire asset while status is ${status}`,
    resolveNextState: () => ({
      toStatus: 'RETIRED',
      assignedTo: null,
      historyEmployee: null,
    }),
    action: 'RETIRED',
    defaultRemarks: 'Asset retired',
    remarks,
  });
}

module.exports = {
  AppError,
  getAllAssets,
  getAssetById,
  getAssetHistory,
  createAsset,
  updateAsset,
  assignAsset,
  returnAsset,
  sendToRepair,
  completeRepair,
  retireAsset,
};
