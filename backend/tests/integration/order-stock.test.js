import request from 'supertest';
import app from '../../src/app.js';
import prisma from '../../src/config/prisma.js';

describe('Integration Test: Orders (PoS) & Stock (Batch 2)', () => {
  let ownerToken;
  let employeeToken;
  let ownerUser;

  let testMenu;
  let testIngredient;
  let initialIngredientStock;

  let createdShiftId = null;
  const createdOrderIds = [];
  const createdMovementIds = [];

  beforeAll(async () => {
    // 1. Login sebagai OWNER dan EMPLOYEE untuk mendapatkan token JWT
    const resOwner = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'owner', password: 'owner123' });
    ownerToken = resOwner.body.data.token;
    ownerUser = resOwner.body.data.user;

    const resEmployee = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'karyawan', password: 'karyawan123' });
    employeeToken = resEmployee.body.data.token;

    // 2. Pastikan tidak ada shift OPEN yang tersisa sebelum test dimulai
    await prisma.shift.updateMany({
      where: { status: 'OPEN' },
      data: { status: 'CLOSED', closedAt: new Date() },
    });

    // 3. Ambil satu menu aktif yang memiliki resep bahan baku aktif dari seed
    testMenu = await prisma.menuItem.findFirst({
      where: {
        isActive: true,
        recipes: {
          some: {
            ingredient: { isActive: true },
          },
        },
      },
      include: {
        recipes: {
          include: { ingredient: true },
        },
      },
      orderBy: { id: 'asc' },
    });

    testIngredient = testMenu.recipes[0].ingredient;
    initialIngredientStock = Number(testIngredient.currentStock);
  });

  afterAll(async () => {
    // Bersihkan seluruh artefak test agar database seed tetap bersih
    if (createdMovementIds.length > 0) {
      await prisma.stockMovement.deleteMany({
        where: { id: { in: createdMovementIds } },
      });
    }

    if (createdOrderIds.length > 0) {
      await prisma.stockMovement.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.orderItem.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }

    if (createdShiftId) {
      await prisma.stockMovement.deleteMany({
        where: { shiftId: createdShiftId },
      });
      await prisma.shift.deleteMany({
        where: { id: createdShiftId },
      });
    }

    // Kembalikan stok seluruh bahan pada resep menu uji ke kondisi semula
    if (testMenu?.recipes) {
      for (const recipe of testMenu.recipes) {
        await prisma.ingredient.update({
          where: { id: recipe.ingredientId },
          data: { currentStock: recipe.ingredient.currentStock },
        });
      }
    }

    await prisma.$disconnect();
  });

  test('POST /api/v1/orders & POST /api/v1/stock/incoming ditolak jika belum ada shift OPEN (409 SHIFT_NOT_OPEN)', async () => {
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        channel: 'STORE',
        paymentMethod: 'CASH',
        items: [{ menuItemId: testMenu.id, quantity: 1 }],
      });

    expect(orderRes.statusCode).toBe(409);
    expect(orderRes.body.success).toBe(false);
    expect(orderRes.body.code).toBe('SHIFT_NOT_OPEN');

    const incomingRes = await request(app)
      .post('/api/v1/stock/incoming')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        items: [{ ingredientId: testIngredient.id, quantity: 100 }],
      });

    expect(incomingRes.statusCode).toBe(409);
    expect(incomingRes.body.success).toBe(false);
    expect(incomingRes.body.code).toBe('SHIFT_NOT_OPEN');
  });

  test('POST /api/v1/orders gagal validasi jika payload tidak valid (400 VALIDATION_ERROR)', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        channel: 'INVALID_CHANNEL',
        paymentMethod: 'CASH',
        items: [],
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  test('POST /api/v1/orders mencatat pesanan, menghitung total di server, memotong stok, dan mencatat StockMovement SALE (201)', async () => {
    // Buka shift sementara untuk pengujian transaksi
    const testDate = new Date('2099-12-31T00:00:00.000Z');
    await prisma.shift.deleteMany({ where: { date: testDate } });

    const openedShift = await prisma.shift.create({
      data: {
        date: testDate,
        shiftNumber: 1,
        status: 'OPEN',
        openedById: ownerUser.id,
      },
    });
    createdShiftId = openedShift.id;

    // Pastikan stok bahan baku mencukupi sebelum transaksi
    for (const recipe of testMenu.recipes) {
      const needed = Number(recipe.quantity) * 5;
      if (Number(recipe.ingredient.currentStock) < needed) {
        await prisma.ingredient.update({
          where: { id: recipe.ingredientId },
          data: { currentStock: needed + 500 },
        });
      }
    }

    const beforeIngredient = await prisma.ingredient.findUnique({
      where: { id: testIngredient.id },
    });
    const stockBefore = Number(beforeIngredient.currentStock);
    const recipeQty = Number(testMenu.recipes[0].quantity);
    const orderQty = 2;

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        channel: 'STORE',
        paymentMethod: 'QRIS',
        items: [{ menuItemId: testMenu.id, quantity: orderQty }],
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.order).toBeDefined();
    expect(Array.isArray(res.body.data.lowStock)).toBe(true);

    const { order } = res.body.data;
    createdOrderIds.push(order.id);

    // Verifikasi kalkulasi harga server
    expect(order.totalAmount).toBe(testMenu.price * orderQty);
    expect(order.paymentMethod).toBe('QRIS');
    expect(order.items).toHaveLength(1);
    expect(order.items[0].subtotal).toBe(testMenu.price * orderQty);

    // Verifikasi pemotongan stok bahan baku
    const afterIngredient = await prisma.ingredient.findUnique({
      where: { id: testIngredient.id },
    });
    expect(Number(afterIngredient.currentStock)).toBeCloseTo(
      stockBefore - recipeQty * orderQty,
      2
    );

    // Verifikasi StockMovement SALE (bernilai negatif)
    const saleMovement = await prisma.stockMovement.findFirst({
      where: {
        orderId: order.id,
        ingredientId: testIngredient.id,
        type: 'SALE',
      },
    });
    expect(saleMovement).not.toBeNull();
    expect(Number(saleMovement.quantity)).toBeCloseTo(-(recipeQty * orderQty), 2);
  });

  test('POST /api/v1/orders gagal dan rollback jika stok bahan baku tidak mencukupi (409)', async () => {
    const beforeIngredient = await prisma.ingredient.findUnique({
      where: { id: testIngredient.id },
    });
    const stockBefore = Number(beforeIngredient.currentStock);

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        channel: 'SHOPEE_FOOD',
        paymentMethod: 'CASH',
        items: [{ menuItemId: testMenu.id, quantity: 999999 }],
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);

    // Pastikan stok tidak berubah (rollback berhasil)
    const afterIngredient = await prisma.ingredient.findUnique({
      where: { id: testIngredient.id },
    });
    expect(Number(afterIngredient.currentStock)).toBe(stockBefore);
  });

  test('GET /api/v1/orders dan GET /api/v1/orders/:id mengembalikan riwayat & detail pesanan (200 & 404)', async () => {
    const listRes = await request(app)
      .get('/api/v1/orders')
      .query({ shiftId: createdShiftId, channel: 'STORE', paymentMethod: 'QRIS' })
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(listRes.statusCode).toBe(200);
    expect(Array.isArray(listRes.body.data.items)).toBe(true);
    expect(listRes.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(listRes.body.data.pagination).toMatchObject({
      page: 1,
      limit: 20,
    });

    const targetOrderId = createdOrderIds[0];
    const detailRes = await request(app)
      .get(`/api/v1/orders/${targetOrderId}`)
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.data.id).toBe(targetOrderId);

    const notFoundRes = await request(app)
      .get('/api/v1/orders/99999999')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(notFoundRes.statusCode).toBe(404);
  });

  test('POST /api/v1/stock/incoming menambah stok bahan baku dan mencatat mutasi INCOMING (201)', async () => {
    const beforeIngredient = await prisma.ingredient.findUnique({
      where: { id: testIngredient.id },
    });
    const stockBefore = Number(beforeIngredient.currentStock);

    const res = await request(app)
      .post('/api/v1/stock/incoming')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        items: [
          {
            ingredientId: testIngredient.id,
            quantity: 250.5,
            note: 'Restock pengujian Batch 2',
          },
        ],
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data[0].type).toBe('INCOMING');
    expect(res.body.data[0].quantity).toBe(250.5);

    createdMovementIds.push(res.body.data[0].id);

    const afterIngredient = await prisma.ingredient.findUnique({
      where: { id: testIngredient.id },
    });
    expect(Number(afterIngredient.currentStock)).toBeCloseTo(stockBefore + 250.5, 2);
  });

  test('GET /api/v1/stock & GET /api/v1/stock/low mengembalikan status stok dan peringatan lowStock (200)', async () => {
    // Set stok bahan uji sementara ke bawah minStock untuk memastikan muncul di /stock/low
    await prisma.ingredient.update({
      where: { id: testIngredient.id },
      data: { currentStock: Number(testIngredient.minStock) },
    });

    const stockRes = await request(app)
      .get('/api/v1/stock')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(stockRes.statusCode).toBe(200);
    expect(Array.isArray(stockRes.body.data)).toBe(true);

    const lowRes = await request(app)
      .get('/api/v1/stock/low')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(lowRes.statusCode).toBe(200);
    expect(Array.isArray(lowRes.body.data)).toBe(true);
    const foundLow = lowRes.body.data.find((item) => item.id === testIngredient.id);
    expect(foundLow).toBeDefined();
    expect(['WASPADA', 'KRITIS']).toContain(foundLow.status);

    // Kembalikan stok sementara
    await prisma.ingredient.update({
      where: { id: testIngredient.id },
      data: { currentStock: initialIngredientStock },
    });
  });

  test('GET /api/v1/stock/movements dibatasi khusus OWNER (403 untuk EMPLOYEE, 200 untuk OWNER)', async () => {
    const empRes = await request(app)
      .get('/api/v1/stock/movements')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(empRes.statusCode).toBe(403);

    const ownerRes = await request(app)
      .get('/api/v1/stock/movements')
      .query({ ingredientId: testIngredient.id })
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(ownerRes.statusCode).toBe(200);
    expect(Array.isArray(ownerRes.body.data.items)).toBe(true);
    expect(ownerRes.body.data.items.length).toBeGreaterThanOrEqual(1);
  });
});
