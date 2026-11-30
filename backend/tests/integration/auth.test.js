import request from 'supertest';
import app from '../../src/app.js';
import prisma from '../../src/config/prisma.js';

describe('Integration Test: Auth & Role Access (Batch 1)', () => {
  let ownerToken;
  let employeeToken;

  afterAll(async () => {
    await prisma.$disconnect();
  });

  test('POST /api/v1/auth/login gagal dengan password salah (401)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'owner', password: 'passwordsalah' });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/v1/auth/login berhasil untuk OWNER dan EMPLOYEE (200)', async () => {
    const resOwner = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'owner', password: 'owner123' });

    expect(resOwner.statusCode).toBe(200);
    expect(resOwner.body.data.token).toBeDefined();
    expect(resOwner.body.data.user.role).toBe('OWNER');
    ownerToken = resOwner.body.data.token;

    const resEmployee = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'karyawan', password: 'karyawan123' });

    expect(resEmployee.statusCode).toBe(200);
    expect(resEmployee.body.data.token).toBeDefined();
    expect(resEmployee.body.data.user.role).toBe('EMPLOYEE');
    employeeToken = resEmployee.body.data.token;
  });

  test('GET /api/v1/menu-items tanpa token ditolak (401)', async () => {
    const res = await request(app).get('/api/v1/menu-items');
    expect(res.statusCode).toBe(401);
  });

  test('EMPLOYEE dapat membaca menu (200) tetapi ditolak saat menambah menu (403)', async () => {
    const getRes = await request(app)
      .get('/api/v1/menu-items')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(getRes.statusCode).toBe(200);

    const postRes = await request(app)
      .post('/api/v1/menu-items')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'Menu Baru', category: 'MINUMAN_REGULER', price: 5000 });
    expect(postRes.statusCode).toBe(403);
  });

  test('OWNER dapat mengakses profil /auth/me dan membaca bahan baku (200)', async () => {
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.data.username).toBe('owner');

    const ingRes = await request(app)
      .get('/api/v1/ingredients')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ingRes.statusCode).toBe(200);
    expect(Array.isArray(ingRes.body.data)).toBe(true);
  });
});