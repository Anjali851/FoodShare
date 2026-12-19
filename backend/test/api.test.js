const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const fs = require('node:fs/promises');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const FoodItem = require('../src/models/FoodItem');
const app = require('../src/app');

let server;
let baseUrl;
let users = [];
let foodItems = [];

const oid = () => new mongoose.Types.ObjectId().toString();

const makeUserDoc = (data) => ({
  _id: oid(),
  name: data.name,
  email: String(data.email).toLowerCase().trim(),
  password: data.password,
  role: data.role || 'restaurant',
  phone: data.phone || '',
  organizationName: data.organizationName || '',
  address: data.address || '',
  accountStatus: data.accountStatus || 'active',
  createdAt: new Date().toISOString(),
  toJSON() {
    const clone = { ...this };
    delete clone.password;
    delete clone.toJSON;
    return clone;
  },
});

const attachRequestIdHelper = (requests) => {
  requests.id = (reqId) =>
    requests.find((r) => String(r._id) === String(reqId)) || null;
  return requests;
};

const makeFoodDoc = (data) => ({
  _id: oid(),
  title: data.title,
  description: data.description || '',
  availableQuantity: data.availableQuantity,
  unit: data.unit || 'plates',
  category: data.category || 'cooked',
  pickupAddress: data.pickupAddress,
  pickupTime: data.pickupTime || 'Today, before 9:00 PM',
  imageUrl: data.imageUrl || '',
  expiresAt: data.expiresAt || null,
  status: data.status || 'available',
  restaurant: data.restaurant,
  requests: attachRequestIdHelper((data.requests || []).map((r) => ({ _id: oid(), ...r }))),
  createdAt: new Date().toISOString(),
  async save() {
    for (const reqItem of this.requests) {
      if (!reqItem._id) reqItem._id = oid();
    }
    attachRequestIdHelper(this.requests);
    return this;
  },
});

const wrapQuery = (resultPromise) => {
  const chain = {
    select() { return chain; },
    sort() { return chain; },
    populate() { return chain; },
    then(onFulfilled, onRejected) {
      return resultPromise.then(onFulfilled, onRejected);
    },
  };
  return chain;
};

test.before(async () => {
  User.find = () => wrapQuery(Promise.resolve(users.map((u) => u.toJSON())));
  User.findOne = (query) =>
    wrapQuery(Promise.resolve(users.find((u) => u.email === query.email) || null));
  User.findById = (id) =>
    wrapQuery(Promise.resolve(users.find((u) => String(u._id) === String(id)) || null));
  User.create = async (data) => {
    const hashed = await bcrypt.hash(data.password, 4);
    const created = makeUserDoc({ ...data, password: hashed });
    users.push(created);
    return created;
  };
  User.findByIdAndUpdate = (id, updates) => {
    const user = users.find((u) => String(u._id) === String(id));
    if (user) Object.assign(user, updates);
    return wrapQuery(Promise.resolve(user ? user.toJSON() : null));
  };
  User.findByIdAndDelete = (id) => {
    const idx = users.findIndex((u) => String(u._id) === String(id));
    const removed = idx === -1 ? null : users.splice(idx, 1)[0];
    return wrapQuery(Promise.resolve(removed ? removed.toJSON() : null));
  };

  FoodItem.find = (filter = {}) => {
    const list = foodItems.filter((item) =>
      Object.entries(filter).every(([key, val]) => {
        if (key === 'title' && val && val.$regex) {
          return new RegExp(val.$regex, val.$options || '').test(item.title);
        }
        return item[key] === val;
      })
    );
    return wrapQuery(Promise.resolve(list));
  };
  FoodItem.findById = (id) =>
    wrapQuery(Promise.resolve(foodItems.find((i) => String(i._id) === String(id)) || null));
  FoodItem.create = async (data) => {
    const created = makeFoodDoc(data);
    foodItems.push(created);
    return created;
  };
  FoodItem.findOneAndUpdate = async (filter, update) => {
    const item = foodItems.find((entry) => {
      if (String(entry._id) !== String(filter._id)) return false;
      if (filter.restaurant && String(entry.restaurant) !== String(filter.restaurant)) {
        return false;
      }
      if (
        filter.availableQuantity?.$gte !== undefined &&
        entry.availableQuantity < filter.availableQuantity.$gte
      ) {
        return false;
      }
      if (filter.requests?.$elemMatch) {
        const match = filter.requests.$elemMatch;
        const reqMatch = entry.requests.find(
          (r) => String(r._id) === String(match._id) && r.status === match.status
        );
        if (!reqMatch) return false;
      }
      return true;
    });

    if (!item) return null;

    if (update.$inc?.availableQuantity !== undefined) {
      item.availableQuantity += update.$inc.availableQuantity;
    }
    if (update.$set?.['requests.$.status'] && filter.requests?.$elemMatch?._id) {
      const target = item.requests.find(
        (r) => String(r._id) === String(filter.requests.$elemMatch._id)
      );
      if (target) target.status = update.$set['requests.$.status'];
    }
    return item;
  };
  FoodItem.findByIdAndDelete = async (id) => {
    const idx = foodItems.findIndex((i) => String(i._id) === String(id));
    return idx === -1 ? null : foodItems.splice(idx, 1)[0];
  };
  FoodItem.updateMany = async (filter, update) => {
    let modifiedCount = 0;
    for (const item of foodItems) {
      const statusOk = !filter.status || item.status === filter.status;
      const expiryFilter = filter.expiresAt;
      const expiryOk =
        !expiryFilter ||
        ((expiryFilter.$ne === undefined || item.expiresAt !== expiryFilter.$ne) &&
          (expiryFilter.$lte === undefined ||
            (item.expiresAt &&
              new Date(item.expiresAt).getTime() <= new Date(expiryFilter.$lte).getTime())));
      if (statusOk && expiryOk && update.$set) {
        Object.assign(item, update.$set);
        modifiedCount += 1;
      }
    }
    return { modifiedCount };
  };

  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

test.after(async () => {
  await new Promise((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve()))
  );
});

test.beforeEach(() => {
  users = [];
  foodItems = [];
});

async function api(path, options = {}, token = '') {
  const headers = {
    'content-type': 'application/json',
    ...options.headers,
  };
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const body = await response.json();
  return { response, body };
}

async function loginAs(email, password, role) {
  return api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, role }),
  });
}

test('1. GET /api/health returns server online status', async () => {
  const { response, body } = await api('/health');
  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.server, 'online');
});

test('2. POST /api/auth/login rejects missing fields, wrong password, and role mismatch', async () => {
  await User.create({
    name: 'Chef Green',
    email: 'restaurant@test.com',
    password: 'password123',
    role: 'restaurant',
  });

  const missing = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'restaurant@test.com' }),
  });
  assert.equal(missing.response.status, 400);

  const wrongPassword = await loginAs('restaurant@test.com', 'wrongpass', 'restaurant');
  assert.equal(wrongPassword.response.status, 401);

  const wrongRole = await loginAs('restaurant@test.com', 'password123', 'NGO');
  assert.equal(wrongRole.response.status, 403);
});

test('3. POST /api/auth/login rejects suspended accounts and issues signed JWT for active users', async () => {
  const activeUser = await User.create({
    name: 'Active NGO',
    email: 'ngo@test.com',
    password: 'password123',
    role: 'NGO',
  });
  await User.create({
    name: 'Suspended NGO',
    email: 'suspended@test.com',
    password: 'password123',
    role: 'NGO',
    accountStatus: 'suspended',
  });

  const suspendedRes = await loginAs('suspended@test.com', 'password123', 'NGO');
  assert.equal(suspendedRes.response.status, 403);

  const okRes = await loginAs('ngo@test.com', 'password123', 'NGO');
  assert.equal(okRes.response.status, 200);
  assert.ok(okRes.body.token);

  const decoded = jwt.verify(
    okRes.body.token,
    process.env.JWT_SECRET || 'foodshare_dev_secret'
  );
  assert.equal(decoded.id, String(activeUser._id));
  assert.equal(decoded.role, 'NGO');
});

test('4. requireAuth rejects missing, tampered, and expired JWT tokens on /api/auth/me', async () => {
  const user = await User.create({
    name: 'Chef Green',
    email: 'restaurant@test.com',
    password: 'password123',
    role: 'restaurant',
  });

  const missingToken = await api('/auth/me');
  assert.equal(missingToken.response.status, 401);

  const tamperedToken = await api('/auth/me', {}, 'not.a.valid.jwt');
  assert.equal(tamperedToken.response.status, 401);

  const expiredToken = jwt.sign(
    { id: String(user._id), role: user.role },
    process.env.JWT_SECRET || 'foodshare_dev_secret',
    { expiresIn: -10 }
  );
  const expiredRes = await api('/auth/me', {}, expiredToken);
  assert.equal(expiredRes.response.status, 401);
});

test('5. Admin-only /api/users routes reject unauthenticated (401) and non-admin (403) callers', async () => {
  await User.create({
    name: 'Chef Green',
    email: 'restaurant@test.com',
    password: 'password123',
    role: 'restaurant',
  });

  assert.equal((await api('/users')).response.status, 401);

  const restToken = (await loginAs('restaurant@test.com', 'password123', 'restaurant'))
    .body.token;
  assert.equal((await api('/users', {}, restToken)).response.status, 403);
  assert.equal(
    (
      await api(
        '/users',
        {
          method: 'POST',
          body: JSON.stringify({
            name: 'Fake Admin',
            email: 'fake@test.com',
            password: 'password123',
            role: 'admin',
          }),
        },
        restToken
      )
    ).response.status,
    403
  );
});

test('6. Admin can list, create, and suspend/activate partner accounts', async () => {
  await User.create({
    name: 'System Admin',
    email: 'admin@test.com',
    password: 'password123',
    role: 'admin',
  });
  const adminToken = (await loginAs('admin@test.com', 'password123', 'admin')).body.token;

  const created = await api(
    '/users',
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Hope NGO',
        email: 'ngo@test.com',
        password: 'password123',
        role: 'NGO',
      }),
    },
    adminToken
  );
  assert.equal(created.response.status, 201);

  const listed = await api('/users', {}, adminToken);
  assert.equal(listed.response.status, 200);
  assert.equal(listed.body.count, 2);

  const suspended = await api(
    `/users/${created.body.data._id}/status`,
    { method: 'PATCH', body: JSON.stringify({ accountStatus: 'suspended' }) },
    adminToken
  );
  assert.equal(suspended.response.status, 200);
  assert.equal(suspended.body.data.accountStatus, 'suspended');
});

test('7. Restaurant ownership is enforced for editing, adding quantity, and deleting listings', async () => {
  await User.create({
    name: 'Owner Rest',
    email: 'rest1@test.com',
    password: 'password123',
    role: 'restaurant',
  });
  await User.create({
    name: 'Other Rest',
    email: 'rest2@test.com',
    password: 'password123',
    role: 'restaurant',
  });
  await User.create({
    name: 'Hope NGO',
    email: 'ngo@test.com',
    password: 'password123',
    role: 'NGO',
  });

  const rest1Token = (await loginAs('rest1@test.com', 'password123', 'restaurant')).body.token;
  const rest2Token = (await loginAs('rest2@test.com', 'password123', 'restaurant')).body.token;
  const ngoToken = (await loginAs('ngo@test.com', 'password123', 'NGO')).body.token;

  // NGO cannot create food listings
  const ngoCreate = await api(
    '/food-items',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Bread',
        availableQuantity: 10,
        pickupAddress: 'Main St',
      }),
    },
    ngoToken
  );
  assert.equal(ngoCreate.response.status, 403);

  const created = await api(
    '/food-items',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Veg Biryani',
        availableQuantity: 20,
        unit: 'plates',
        pickupAddress: 'Banjara Hills',
      }),
    },
    rest1Token
  );
  assert.equal(created.response.status, 201);
  const itemId = created.body.data._id;

  // Another restaurant gets 403 on edit, add-quantity, and delete
  assert.equal(
    (
      await api(
        `/food-items/${itemId}`,
        { method: 'PATCH', body: JSON.stringify({ title: 'Hijacked' }) },
        rest2Token
      )
    ).response.status,
    403
  );
  assert.equal(
    (
      await api(
        `/food-items/${itemId}/quantity`,
        { method: 'PATCH', body: JSON.stringify({ addQuantity: 5 }) },
        rest2Token
      )
    ).response.status,
    403
  );
  assert.equal(
    (await api(`/food-items/${itemId}`, { method: 'DELETE' }, rest2Token)).response.status,
    403
  );

  // Owning restaurant can edit, add quantity, and delete
  const edited = await api(
    `/food-items/${itemId}`,
    { method: 'PATCH', body: JSON.stringify({ title: 'Veg Biryani & Raita' }) },
    rest1Token
  );
  assert.equal(edited.response.status, 200);
  assert.equal(edited.body.data.title, 'Veg Biryani & Raita');

  const added = await api(
    `/food-items/${itemId}/quantity`,
    { method: 'PATCH', body: JSON.stringify({ addQuantity: 5 }) },
    rest1Token
  );
  assert.equal(added.response.status, 200);
  assert.equal(added.body.data.availableQuantity, 25);

  const deleted = await api(`/food-items/${itemId}`, { method: 'DELETE' }, rest1Token);
  assert.equal(deleted.response.status, 200);
});

test('8. NGO food request validation blocks non-NGOs, over-quantity, and collected items', async () => {
  await User.create({
    name: 'Owner Rest',
    email: 'rest1@test.com',
    password: 'password123',
    role: 'restaurant',
  });
  await User.create({
    name: 'Hope NGO',
    email: 'ngo@test.com',
    password: 'password123',
    role: 'NGO',
  });

  const restToken = (await loginAs('rest1@test.com', 'password123', 'restaurant')).body.token;
  const ngoToken = (await loginAs('ngo@test.com', 'password123', 'NGO')).body.token;

  const created = await api(
    '/food-items',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Salad Bowls',
        availableQuantity: 10,
        unit: 'bowls',
        pickupAddress: 'Hitech City',
      }),
    },
    restToken
  );
  const itemId = created.body.data._id;

  // Restaurant cannot submit NGO requests
  const restReq = await api(
    `/food-items/${itemId}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 2 }) },
    restToken
  );
  assert.equal(restReq.response.status, 403);

  // Over-quantity request blocked
  const overReq = await api(
    `/food-items/${itemId}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 15 }) },
    ngoToken
  );
  assert.equal(overReq.response.status, 400);

  // Mark item collected via edit, then confirm request is blocked
  await api(
    `/food-items/${itemId}`,
    { method: 'PATCH', body: JSON.stringify({ availableQuantity: 0 }) },
    restToken
  );
  const collectedReq = await api(
    `/food-items/${itemId}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 1 }) },
    ngoToken
  );
  assert.equal(collectedReq.response.status, 400);
});

test('9. Request approval deducts quantity atomically, handles reject, and detects concurrent conflict', async () => {
  await User.create({
    name: 'Owner Rest',
    email: 'rest1@test.com',
    password: 'password123',
    role: 'restaurant',
  });
  await User.create({
    name: 'NGO 1',
    email: 'ngo1@test.com',
    password: 'password123',
    role: 'NGO',
  });
  await User.create({
    name: 'NGO 2',
    email: 'ngo2@test.com',
    password: 'password123',
    role: 'NGO',
  });

  const restToken = (await loginAs('rest1@test.com', 'password123', 'restaurant')).body.token;
  const ngo1Token = (await loginAs('ngo1@test.com', 'password123', 'NGO')).body.token;
  const ngo2Token = (await loginAs('ngo2@test.com', 'password123', 'NGO')).body.token;

  const created = await api(
    '/food-items',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Dinner Meals',
        availableQuantity: 10,
        unit: 'meals',
        pickupAddress: 'Madhapur',
      }),
    },
    restToken
  );
  const itemId = created.body.data._id;

  const req1 = await api(
    `/food-items/${itemId}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 6 }) },
    ngo1Token
  );
  const req2 = await api(
    `/food-items/${itemId}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 6 }) },
    ngo2Token
  );
  const req1Id = req1.body.data.requests[0]._id;
  const req2Id = req2.body.data.requests[1]._id;

  // Approve first 6 meals -> 4 remaining
  const approved1 = await api(
    `/food-items/${itemId}/requests/${req1Id}`,
    { method: 'PATCH', body: JSON.stringify({ action: 'approve' }) },
    restToken
  );
  assert.equal(approved1.response.status, 200);
  assert.equal(approved1.body.data.availableQuantity, 4);

  // Approving second 6 meals when only 4 remain fails with 400
  const overApprove = await api(
    `/food-items/${itemId}/requests/${req2Id}`,
    { method: 'PATCH', body: JSON.stringify({ action: 'approve' }) },
    restToken
  );
  assert.equal(overApprove.response.status, 400);

  // Rejecting second request keeps 4 meals available
  const rejected2 = await api(
    `/food-items/${itemId}/requests/${req2Id}`,
    { method: 'PATCH', body: JSON.stringify({ action: 'reject' }) },
    restToken
  );
  assert.equal(rejected2.response.status, 200);
  assert.equal(rejected2.body.data.availableQuantity, 4);
  assert.equal(rejected2.body.data.requests[1].status, 'rejected');
});

test('10. NGO can cancel its own pending request, but not another NGO or approved request', async () => {
  await User.create({
    name: 'Owner Rest',
    email: 'rest1@test.com',
    password: 'password123',
    role: 'restaurant',
  });
  await User.create({
    name: 'NGO 1',
    email: 'ngo1@test.com',
    password: 'password123',
    role: 'NGO',
  });
  await User.create({
    name: 'NGO 2',
    email: 'ngo2@test.com',
    password: 'password123',
    role: 'NGO',
  });

  const restToken = (await loginAs('rest1@test.com', 'password123', 'restaurant')).body.token;
  const ngo1Token = (await loginAs('ngo1@test.com', 'password123', 'NGO')).body.token;
  const ngo2Token = (await loginAs('ngo2@test.com', 'password123', 'NGO')).body.token;

  const created = await api(
    '/food-items',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Fruit Bowls',
        availableQuantity: 10,
        pickupAddress: 'Hitech City',
      }),
    },
    restToken
  );
  const itemId = created.body.data._id;

  const req1 = await api(
    `/food-items/${itemId}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 3 }) },
    ngo1Token
  );
  const req1Id = req1.body.data.requests[0]._id;

  // Another NGO cannot cancel ngo1's request
  const otherCancel = await api(
    `/food-items/${itemId}/requests/${req1Id}`,
    { method: 'DELETE' },
    ngo2Token
  );
  assert.equal(otherCancel.response.status, 403);

  // Owning NGO cancels pending request
  const okCancel = await api(
    `/food-items/${itemId}/requests/${req1Id}`,
    { method: 'DELETE' },
    ngo1Token
  );
  assert.equal(okCancel.response.status, 200);
  assert.equal(okCancel.body.data.requests.length, 0);

  // Approved requests cannot be cancelled
  const req2 = await api(
    `/food-items/${itemId}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 2 }) },
    ngo1Token
  );
  const req2Id = req2.body.data.requests[0]._id;
  await api(
    `/food-items/${itemId}/requests/${req2Id}`,
    { method: 'PATCH', body: JSON.stringify({ action: 'approve' }) },
    restToken
  );
  const cancelApproved = await api(
    `/food-items/${itemId}/requests/${req2Id}`,
    { method: 'DELETE' },
    ngo1Token
  );
  assert.equal(cancelApproved.response.status, 400);
});

test('11. Past-deadline listings expire automatically and block new requests or approvals', async () => {
  const rest = await User.create({
    name: 'Owner Rest',
    email: 'rest1@test.com',
    password: 'password123',
    role: 'restaurant',
  });
  await User.create({
    name: 'NGO 1',
    email: 'ngo1@test.com',
    password: 'password123',
    role: 'NGO',
  });

  const restToken = (await loginAs('rest1@test.com', 'password123', 'restaurant')).body.token;
  const ngoToken = (await loginAs('ngo1@test.com', 'password123', 'NGO')).body.token;

  // Rejects creating a listing with a past deadline
  const pastCreate = await api(
    '/food-items',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Old Bread',
        availableQuantity: 5,
        pickupAddress: 'Jubilee Hills',
        expiresAt: new Date(Date.now() - 60_000).toISOString(),
      }),
    },
    restToken
  );
  assert.equal(pastCreate.response.status, 400);

  // Seed an item whose deadline has now elapsed
  const item = await FoodItem.create({
    title: 'Expiring Curry',
    availableQuantity: 10,
    pickupAddress: 'Madhapur',
    expiresAt: new Date(Date.now() - 5_000),
    status: 'available',
    restaurant: rest._id,
  });

  // GET /api/food-items automatically marks it expired
  const listRes = await api('/food-items?status=expired');
  assert.equal(listRes.response.status, 200);
  assert.equal(listRes.body.count, 1);
  assert.equal(listRes.body.data[0].status, 'expired');

  // NGO cannot request an expired listing
  const reqExpired = await api(
    `/food-items/${item._id}/request`,
    { method: 'POST', body: JSON.stringify({ requestedQuantity: 2 }) },
    ngoToken
  );
  assert.equal(reqExpired.response.status, 400);
});

test('12. Optional food photo upload validates MIME type, rejects base64, and saves imageUrl', async () => {
  await User.create({
    name: 'Owner Rest',
    email: 'rest1@test.com',
    password: 'password123',
    role: 'restaurant',
  });
  const restToken = (await loginAs('rest1@test.com', 'password123', 'restaurant')).body.token;

  // Rejects base64 data URLs in JSON payload
  const base64Res = await api(
    '/food-items',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Base64 Item',
        availableQuantity: 5,
        pickupAddress: 'Hyderabad',
        imageUrl: 'data:image/png;base64,AAAA',
      }),
    },
    restToken
  );
  assert.equal(base64Res.response.status, 400);

  // Rejects non-image multipart upload
  const badForm = new FormData();
  badForm.append('title', 'Text File Food');
  badForm.append('availableQuantity', '5');
  badForm.append('pickupAddress', 'Hyderabad');
  badForm.append('photo', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');

  const badUpload = await fetch(`${baseUrl}/food-items`, {
    method: 'POST',
    headers: { authorization: `Bearer ${restToken}` },
    body: badForm,
  });
  assert.equal(badUpload.status, 400);

  // Accepts valid PNG upload and stores hosted/local imageUrl
  const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const okForm = new FormData();
  okForm.append('title', 'Photo Biryani');
  okForm.append('availableQuantity', '10');
  okForm.append('pickupAddress', 'Banjara Hills');
  okForm.append('photo', new Blob([pngBytes], { type: 'image/png' }), 'biryani.png');

  const okUpload = await fetch(`${baseUrl}/food-items`, {
    method: 'POST',
    headers: { authorization: `Bearer ${restToken}` },
    body: okForm,
  });
  const okBody = await okUpload.json();
  assert.equal(okUpload.status, 201);
  assert.match(okBody.data.imageUrl, /^\/uploads\/food-.*\.png$/);

  // Clean up test-uploaded file
  const uploadedPath = path.resolve(
    __dirname,
    '../uploads',
    path.basename(okBody.data.imageUrl)
  );
  await fs.rm(uploadedPath, { force: true });
});
