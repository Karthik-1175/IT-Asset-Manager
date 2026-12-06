const request = require('supertest');
const app = require('./app');
const pool = require('./db');
const { seedDefaultAdmin } = require('./server');

const createdAssetIds = [];
let sequence = 0;
let authToken = '';

function uniqueSuffix() {
  sequence += 1;
  return `${Date.now()}-${sequence}`;
}

function buildAssetPayload(overrides = {}) {
  const suffix = uniqueSuffix();
  return {
    asset_tag: `TEST-TAG-${suffix}`,
    name: `Test Laptop ${suffix}`,
    category: 'Laptop',
    serial_number: `TEST-SN-${suffix}`,
    notes: 'Initial test asset',
    ...overrides,
  };
}

function authed(req) {
  return req.set('Authorization', `Bearer ${authToken}`);
}

async function createTestAsset(overrides = {}) {
  const payload = buildAssetPayload(overrides);
  const res = await authed(request(app).post('/api/assets')).send(payload);
  if (res.status === 201 && res.body?.id) {
    createdAssetIds.push(res.body.id);
  }
  return { res, payload };
}

beforeAll(async () => {
  await seedDefaultAdmin();
  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'admin@company.com',
    password: 'Admin@123',
  });
  expect(loginRes.status).toBe(200);
  authToken = loginRes.body.token;
});

afterEach(async () => {
  if (createdAssetIds.length > 0) {
    const ids = createdAssetIds.splice(0, createdAssetIds.length);
    await pool.query('DELETE FROM assets WHERE id IN (?)', [ids]);
  }
});

afterAll(async () => {
  await pool.end();
});

describe('Admin Authentication & Access Control', () => {
  test('blocks unauthenticated and invalid-token requests to /api/assets with 401', async () => {
    const missingTokenRes = await request(app).get('/api/assets');
    expect(missingTokenRes.status).toBe(401);
    expect(missingTokenRes.body.error).toBeDefined();

    const invalidTokenRes = await request(app)
      .get('/api/assets')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidTokenRes.status).toBe(401);
    expect(invalidTokenRes.body.error).toBeDefined();
  });

  test('disables public registration on /api/auth/register with 403', async () => {
    const registerRes = await request(app).post('/api/auth/register').send({
      full_name: 'Someone',
      email: 'someone@company.com',
      password: 'Password123',
    });
    expect(registerRes.status).toBe(403);
    expect(registerRes.body.error).toBe(
      'Public registration is disabled. Contact IT Administration.'
    );
  });

  test('rejects invalid admin login credentials and returns profile on /api/auth/me', async () => {
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@company.com',
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);

    const meRes = await authed(request(app).get('/api/auth/me'));
    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toMatchObject({
      full_name: 'IT Admin',
      email: 'admin@company.com',
      role: 'ADMIN',
    });
  });
});

describe('IT Asset Lifecycle Management API', () => {
  test('creates an asset in AVAILABLE status and logs CREATED in history', async () => {
    const { res, payload } = await createTestAsset();

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      asset_tag: payload.asset_tag,
      name: payload.name,
      category: payload.category,
      serial_number: payload.serial_number,
      status: 'AVAILABLE',
      assigned_to: null,
      notes: payload.notes,
    });

    const detailRes = await authed(request(app).get(`/api/assets/${res.body.id}`));
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.history).toHaveLength(1);
    expect(detailRes.body.history[0]).toMatchObject({
      action: 'CREATED',
      from_status: null,
      to_status: 'AVAILABLE',
    });
  });

  test('rejects duplicate asset_tag and duplicate serial_number with 409', async () => {
    const { res: firstRes, payload } = await createTestAsset();
    expect(firstRes.status).toBe(201);

    const dupTagRes = await authed(request(app).post('/api/assets')).send(
      buildAssetPayload({
        asset_tag: payload.asset_tag,
      })
    );
    expect(dupTagRes.status).toBe(409);
    expect(dupTagRes.body.error).toBeDefined();

    const dupSerialRes = await authed(request(app).post('/api/assets')).send(
      buildAssetPayload({
        serial_number: payload.serial_number,
      })
    );
    expect(dupSerialRes.status).toBe(409);
    expect(dupSerialRes.body.error).toBeDefined();
  });

  test('blocks assigning an already-assigned asset with 400', async () => {
    const { res: created } = await createTestAsset();
    const assetId = created.body.id;

    const firstAssign = await authed(
      request(app).post(`/api/assets/${assetId}/assign`)
    ).send({ assigned_to: 'Alice Johnson' });
    expect(firstAssign.status).toBe(200);
    expect(firstAssign.body.status).toBe('ASSIGNED');
    expect(firstAssign.body.assigned_to).toBe('Alice Johnson');

    const secondAssign = await authed(
      request(app).post(`/api/assets/${assetId}/assign`)
    ).send({ assigned_to: 'Bob Smith' });
    expect(secondAssign.status).toBe(400);
    expect(secondAssign.body.error).toMatch(/ASSIGNED/);
  });

  test('blocks returning an unallocated (AVAILABLE) asset with 400', async () => {
    const { res: created } = await createTestAsset();
    const assetId = created.body.id;

    const returnRes = await authed(
      request(app).post(`/api/assets/${assetId}/return`)
    ).send({ status: 'AVAILABLE' });

    expect(returnRes.status).toBe(400);
    expect(returnRes.body.error).toMatch(/AVAILABLE/);
  });

  test('executes full lifecycle flow and verifies asset_history', async () => {
    const { res: created, payload } = await createTestAsset({
      name: 'Latitude 7440',
      category: 'Laptop',
      notes: 'Base config',
    });
    expect(created.status).toBe(201);
    const assetId = created.body.id;

    const updated = await authed(request(app).put(`/api/assets/${assetId}`)).send({
      name: 'Dell Latitude 7440',
      category: 'Ultrabook',
      notes: 'Upgraded to 32GB RAM',
    });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      name: 'Dell Latitude 7440',
      category: 'Ultrabook',
      notes: 'Upgraded to 32GB RAM',
      status: 'AVAILABLE',
    });

    const listRes = await authed(request(app).get('/api/assets')).query({
      status: 'AVAILABLE',
      search: payload.asset_tag,
    });
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((a) => a.id === assetId)).toBe(true);

    const assigned = await authed(
      request(app).post(`/api/assets/${assetId}/assign`)
    ).send({ assigned_to: 'Jane Doe' });
    expect(assigned.status).toBe(200);
    expect(assigned.body.status).toBe('ASSIGNED');
    expect(assigned.body.assigned_to).toBe('Jane Doe');

    const retireWhileAssigned = await authed(
      request(app).post(`/api/assets/${assetId}/retire`)
    ).send({});
    expect(retireWhileAssigned.status).toBe(400);

    const returnedToRepair = await authed(
      request(app).post(`/api/assets/${assetId}/return`)
    ).send({ status: 'IN_REPAIR', remarks: 'Flickering screen' });
    expect(returnedToRepair.status).toBe(200);
    expect(returnedToRepair.body.status).toBe('IN_REPAIR');
    expect(returnedToRepair.body.assigned_to).toBeNull();

    const repaired = await authed(
      request(app).post(`/api/assets/${assetId}/complete-repair`)
    ).send({ remarks: 'Replaced display cable' });
    expect(repaired.status).toBe(200);
    expect(repaired.body.status).toBe('AVAILABLE');

    const sentToRepair = await authed(
      request(app).post(`/api/assets/${assetId}/repair`)
    ).send({ remarks: 'Battery diagnostic' });
    expect(sentToRepair.status).toBe(200);
    expect(sentToRepair.body.status).toBe('IN_REPAIR');

    const retired = await authed(
      request(app).post(`/api/assets/${assetId}/retire`)
    ).send({ remarks: 'End of hardware lifecycle' });
    expect(retired.status).toBe(200);
    expect(retired.body.status).toBe('RETIRED');

    const retireAgain = await authed(
      request(app).post(`/api/assets/${assetId}/retire`)
    ).send({});
    expect(retireAgain.status).toBe(400);

    const detail = await authed(request(app).get(`/api/assets/${assetId}`));
    expect(detail.status).toBe(200);

    const historyEvents = detail.body.history.map((h) => ({
      action: h.action,
      from_status: h.from_status,
      to_status: h.to_status,
      employee_name: h.employee_name,
    }));

    expect(historyEvents).toEqual([
      {
        action: 'CREATED',
        from_status: null,
        to_status: 'AVAILABLE',
        employee_name: null,
      },
      {
        action: 'UPDATED',
        from_status: 'AVAILABLE',
        to_status: 'AVAILABLE',
        employee_name: null,
      },
      {
        action: 'ASSIGNED',
        from_status: 'AVAILABLE',
        to_status: 'ASSIGNED',
        employee_name: 'Jane Doe',
      },
      {
        action: 'RETURNED',
        from_status: 'ASSIGNED',
        to_status: 'IN_REPAIR',
        employee_name: 'Jane Doe',
      },
      {
        action: 'REPAIR_COMPLETED',
        from_status: 'IN_REPAIR',
        to_status: 'AVAILABLE',
        employee_name: null,
      },
      {
        action: 'SENT_TO_REPAIR',
        from_status: 'AVAILABLE',
        to_status: 'IN_REPAIR',
        employee_name: null,
      },
      {
        action: 'RETIRED',
        from_status: 'IN_REPAIR',
        to_status: 'RETIRED',
        employee_name: null,
      },
    ]);
  });
});
