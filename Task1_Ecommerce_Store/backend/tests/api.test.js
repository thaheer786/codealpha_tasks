process.env.USE_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_jwt_secret_for_automated_suite';
process.env.NODE_ENV = 'test';

const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('../seed');
const Product = require('../models/Product');

let server;
let baseUrl;

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  await connectDB();
  await seedDatabase({ reset: true });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  console.log(`Test server started on ${baseUrl}`);

  try {
    // 1. Health check
    {
      const res = await request('/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.data.status, 'OK');
      console.log('PASS: GET /api/health');
    }

    // 2. Auth: Register, Duplicate Email, Login, Profile
    let customerToken;
    let secondCustomerToken;
    let adminToken;

    {
      const badReg = await request('/api/auth/register', {
        method: 'POST',
        body: { name: 'Short', email: 'bad@test.com', password: '123' },
      });
      assert.equal(badReg.status, 400);

      const reg = await request('/api/auth/register', {
        method: 'POST',
        body: { name: 'Priya Nair', email: 'priya@test.com', password: 'Password123' },
      });
      assert.equal(reg.status, 201);
      assert.ok(reg.data.token);
      assert.equal(reg.data.user.role, 'user');
      customerToken = reg.data.token;

      const dupReg = await request('/api/auth/register', {
        method: 'POST',
        body: { name: 'Priya Nair', email: 'priya@test.com', password: 'Password123' },
      });
      assert.equal(dupReg.status, 409);

      const reg2 = await request('/api/auth/register', {
        method: 'POST',
        body: { name: 'Rohan Mehta', email: 'rohan@test.com', password: 'Password123' },
      });
      assert.equal(reg2.status, 201);
      secondCustomerToken = reg2.data.token;

      const unauthProfile = await request('/api/auth/profile');
      assert.equal(unauthProfile.status, 401);

      const profile = await request('/api/auth/profile', { token: customerToken });
      assert.equal(profile.status, 200);
      assert.equal(profile.data.user.email, 'priya@test.com');

      const adminLogin = await request('/api/auth/login', {
        method: 'POST',
        body: {
          email: process.env.SEED_ADMIN_EMAIL || 'admin@novacart.com',
          password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
        },
      });
      assert.equal(adminLogin.status, 200);
      assert.equal(adminLogin.data.user.role, 'admin');
      adminToken = adminLogin.data.token;

      console.log('PASS: Authentication APIs (register, login, profile, validation, duplicate check)');
    }

    // 3. Products: List, Filter, Search, Single, Admin CRUD & Role Protection
    let firstProduct;
    let createdProductId;

    {
      const list = await request('/api/products');
      assert.equal(list.status, 200);
      assert.equal(list.data.total, 12);
      assert.ok(list.data.categories.includes('Electronics'));
      firstProduct = list.data.products[0];

      const catFilter = await request('/api/products?category=Electronics');
      assert.equal(catFilter.status, 200);
      assert.ok(catFilter.data.products.every((p) => p.category === 'Electronics'));

      const search = await request('/api/products?search=Headphones');
      assert.equal(search.status, 200);
      assert.ok(search.data.products.length >= 1);

      const single = await request(`/api/products/${firstProduct._id}`);
      assert.equal(single.status, 200);
      assert.equal(single.data.product._id, firstProduct._id);

      const badId = await request('/api/products/not-a-valid-id');
      assert.equal(badId.status, 400);

      // Customer cannot create product
      const forbiddenCreate = await request('/api/products', {
        method: 'POST',
        token: customerToken,
        body: {
          name: 'Unauthorized Item',
          description: 'Should fail',
          price: 10,
          image: '/assets/images/products/placeholder.svg',
          category: 'Electronics',
          stock: 5,
        },
      });
      assert.equal(forbiddenCreate.status, 403);

      // Admin can create, update, and delete product
      const adminCreate = await request('/api/products', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'Studio USB-C Hub',
          description: '7-in-1 aluminum USB-C hub with 100W PD and 4K HDMI.',
          price: 49.5,
          image: '/assets/images/products/placeholder.svg',
          category: 'Electronics',
          stock: 15,
          featured: false,
        },
      });
      assert.equal(adminCreate.status, 201);
      createdProductId = adminCreate.data.product._id;

      const adminUpdate = await request(`/api/products/${createdProductId}`, {
        method: 'PUT',
        token: adminToken,
        body: { price: 44.5, stock: 12 },
      });
      assert.equal(adminUpdate.status, 200);
      assert.equal(adminUpdate.data.product.price, 44.5);
      assert.equal(adminUpdate.data.product.stock, 12);

      console.log('PASS: Product APIs (list, filter, search, getById, admin CRUD, RBAC 403)');
    }

    // 4. Orders: Create COD Order, Stock Decrement, My Orders, Order Details Access Control, Admin Status Update
    let createdOrderId;
    {
      const beforeProd = await Product.findById(createdProductId);
      const qtyToOrder = 2;

      const orderRes = await request('/api/orders', {
        method: 'POST',
        token: customerToken,
        body: {
          products: [{ product: createdProductId, quantity: qtyToOrder }],
          shippingAddress: {
            fullName: 'Priya Nair',
            address: '101 Indiranagar 12th Main',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560038',
            country: 'India',
          },
          phone: '+91 9876543210',
          paymentMethod: 'Cash on Delivery',
        },
      });
      assert.equal(orderRes.status, 201);
      assert.ok(orderRes.data.order.orderId.startsWith('ORD-'));
      assert.equal(orderRes.data.order.totalAmount, Number((44.5 * qtyToOrder).toFixed(2)));
      assert.equal(orderRes.data.order.orderStatus, 'Pending');
      assert.equal(orderRes.data.order.paymentMethod, 'Cash on Delivery');
      createdOrderId = orderRes.data.order._id;

      const afterProd = await Product.findById(createdProductId);
      assert.equal(afterProd.stock, beforeProd.stock - qtyToOrder);

      // Insufficient stock rejection
      const overOrder = await request('/api/orders', {
        method: 'POST',
        token: customerToken,
        body: {
          products: [{ product: createdProductId, quantity: 999 }],
          shippingAddress: {
            fullName: 'Priya Nair',
            address: '101 Indiranagar',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560038',
          },
          phone: '+91 9876543210',
        },
      });
      assert.equal(overOrder.status, 400);

      // My orders
      const myOrders = await request('/api/orders/my-orders', { token: customerToken });
      assert.equal(myOrders.status, 200);
      assert.equal(myOrders.data.orders.length, 1);

      // Another customer cannot view Priya's order
      const otherUserRead = await request(`/api/orders/${createdOrderId}`, {
        token: secondCustomerToken,
      });
      assert.equal(otherUserRead.status, 403);

      // Customer cannot list all orders or update order status
      const customerAllOrders = await request('/api/orders', { token: customerToken });
      assert.equal(customerAllOrders.status, 403);

      const customerStatusUpdate = await request(`/api/orders/${createdOrderId}/status`, {
        method: 'PUT',
        token: customerToken,
        body: { orderStatus: 'Delivered' },
      });
      assert.equal(customerStatusUpdate.status, 403);

      // Admin can list all orders and update status
      const adminAllOrders = await request('/api/orders', { token: adminToken });
      assert.equal(adminAllOrders.status, 200);
      assert.equal(adminAllOrders.data.orders.length, 1);

      const adminStatusUpdate = await request(`/api/orders/${createdOrderId}/status`, {
        method: 'PUT',
        token: adminToken,
        body: { orderStatus: 'Processing' },
      });
      assert.equal(adminStatusUpdate.status, 200);
      assert.equal(adminStatusUpdate.data.order.orderStatus, 'Processing');

      const adminDelivered = await request(`/api/orders/${createdOrderId}/status`, {
        method: 'PUT',
        token: adminToken,
        body: { orderStatus: 'Delivered' },
      });
      assert.equal(adminDelivered.status, 200);
      assert.equal(adminDelivered.data.order.orderStatus, 'Delivered');

      // Admin delete test product
      const adminDelete = await request(`/api/products/${createdProductId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(adminDelete.status, 200);

      console.log('PASS: Order APIs & Admin Order Management');
    }

    console.log('\nALL API INTEGRATION TESTS PASSED SUCCESSFULLY!');
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
