import 'dotenv/config';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/prisma.js';

const rawData = {
  products: [
    { name: 'Teh Ori', group: 'REGULER', variant: 'A', price: 3000 },
    { name: 'Teh Ori', group: 'REGULER', variant: 'B', price: 5000 },
    { name: 'Teh Kampul', group: 'REGULER', variant: 'A', price: 5000 },
    { name: 'Teh Kampul', group: 'REGULER', variant: 'B', price: 7000 },
    { name: 'Jeruk Peras', group: 'REGULER', variant: 'A', price: 4000 },
    { name: 'Jeruk Peras', group: 'REGULER', variant: 'B', price: 6000 },
    { name: 'Jeruk Nipis', group: 'REGULER', variant: 'A', price: 5000 },
    { name: 'Jeruk Nipis', group: 'REGULER', variant: 'B', price: 7000 },
    { name: 'Nutrisari Ri Tea', group: 'VARIAN', variant: 'A', price: 6000 },
    { name: 'Nutrisari Ri Tea', group: 'VARIAN', variant: 'B', price: 8000 },
    { name: 'Soda Gembira', group: 'VARIAN', variant: 'A', price: 10000 },
    { name: 'Soda Gembira', group: 'VARIAN', variant: 'B', price: 12000 },
    { name: 'Nutrisari', group: 'VARIAN', variant: 'A', price: 5000 },
    { name: 'Nutrisari', group: 'VARIAN', variant: 'B', price: 7000 },
    { name: 'Milk Tea', group: 'VARIAN', variant: 'A', price: 6000 },
    { name: 'Milk Tea', group: 'VARIAN', variant: 'B', price: 8000 },
    { name: 'Milo', group: 'VARIAN', variant: 'A', price: 6000 },
    { name: 'Milo', group: 'VARIAN', variant: 'B', price: 8000 },
    { name: 'Susu Putih', group: 'VARIAN', variant: 'A', price: 5000 },
    { name: 'Susu Putih', group: 'VARIAN', variant: 'B', price: 7000 },
    { name: 'Susu Coklat', group: 'VARIAN', variant: 'A', price: 5000 },
    { name: 'Susu Coklat', group: 'VARIAN', variant: 'B', price: 7000 },
    { name: 'Kopi', group: 'VARIAN', variant: 'A', price: 5000 },
    { name: 'Kopi', group: 'VARIAN', variant: 'B', price: 7000 },
    { name: 'Jasuke Ori', group: 'JASUKE', variant: null, price: 10000 },
    { name: 'Ori Coklat', group: 'JASUKE', variant: null, price: 13000 },
    { name: 'Ori Matcha', group: 'JASUKE', variant: null, price: 13000 },
    { name: 'Ori Cream Cheese', group: 'JASUKE', variant: null, price: 13000 },
    { name: 'Ori Taro', group: 'JASUKE', variant: null, price: null },
    { name: 'Ori Tiramisu', group: 'JASUKE', variant: null, price: 13000 },
    { name: 'Pangsit Ayam', group: 'SNACK', variant: null, price: 13000 },
    { name: 'Pangsit Keju', group: 'SNACK', variant: null, price: 13000 },
    { name: 'Pangsit Mix', group: 'SNACK', variant: null, price: 15000 },
    { name: 'Cilok', group: 'SNACK', variant: null, price: 5000 },
    { name: 'Jasuke Moza Ori', group: 'JASUKE', variant: null, price: 13000 },
    { name: 'Moza Coklat', group: 'JASUKE', variant: null, price: null },
    { name: 'Moza Matcha Large', group: 'JASUKE', variant: null, price: null },
    { name: 'Moza Cream Cheese', group: 'JASUKE', variant: null, price: null },
    { name: 'Moza Taro', group: 'JASUKE', variant: null, price: null },
    { name: 'Moza Tiramisu', group: 'JASUKE', variant: null, price: 16000 },
  ],
};

function mapMenuCategory({ group, variant }) {
  if (group === 'REGULER') {
    return variant === 'B' ? 'MINUMAN_JUMBO' : 'MINUMAN_REGULER';
  }
  if (group === 'VARIAN') {
    return variant === 'B' ? 'MINUMAN_VARIAN_JUMBO' : 'MINUMAN_VARIAN';
  }
  if (group === 'JASUKE') {
    return 'JASUKE';
  }
  return 'SNACK_MAKANAN';
}

function formatCode(prefix, number) {
  return `${prefix}-${String(number).padStart(2, '0')}`;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed akun demo dinonaktifkan di production. Buat akun production secara manual.');
  }
  console.log('Mulai seeding database Mr. Tea & Jasuke...');

  // 1. Seed 2 Akun Demo (OWNER & EMPLOYEE)
  const ownerHash = await bcrypt.hash('owner123', 10);
  const employeeHash = await bcrypt.hash('karyawan123', 10);

  await prisma.user.upsert({
    where: { username: 'owner' },
    update: {},
    create: {
      name: 'Rona Pavita (Owner)',
      username: 'owner',
      passwordHash: ownerHash,
      role: 'OWNER',
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { username: 'karyawan' },
    update: {},
    create: {
      name: 'Kasir Shift',
      username: 'karyawan',
      passwordHash: employeeHash,
      role: 'EMPLOYEE',
      isActive: true,
    },
  });

  // 2. Seed Bahan Baku Utama (criticalStock <= minStock)
  const ingredientsData = [
    {
      code: 'BHN-01',
      name: 'Daun Teh',
      category: 'Bahan Utama',
      unit: 'gram',
      currentStock: 2000,
      defaultOpeningStock: 2000,
      minStock: 300,
      criticalStock: 150,
      dataSource: 'ASUMSI',
    },
    {
      code: 'BHN-02',
      name: 'Gula Pasir',
      category: 'Bahan Utama',
      unit: 'gram',
      currentStock: 5000,
      defaultOpeningStock: 5000,
      minStock: 1000,
      criticalStock: 400,
      dataSource: 'ASUMSI',
    },
    {
      code: 'BHN-03',
      name: 'Cup M',
      category: 'Kemasan',
      unit: 'pcs',
      currentStock: 200,
      defaultOpeningStock: 200,
      minStock: 50,
      criticalStock: 25,
      dataSource: 'ASLI',
    },
    {
      code: 'BHN-04',
      name: 'Cup L',
      category: 'Kemasan',
      unit: 'pcs',
      currentStock: 150,
      defaultOpeningStock: 150,
      minStock: 30,
      criticalStock: 15,
      dataSource: 'ASLI',
    },
    {
      code: 'BHN-05',
      name: 'Jagung Manis',
      category: 'Bahan Utama',
      unit: 'gram',
      currentStock: 3000,
      defaultOpeningStock: 3000,
      minStock: 500,
      criticalStock: 250,
      dataSource: 'ASUMSI',
    },
    {
      code: 'BHN-06',
      name: 'Susu Kental Manis',
      category: 'Topping & Pelengkap',
      unit: 'ml',
      currentStock: 2000,
      defaultOpeningStock: 2000,
      minStock: 400,
      criticalStock: 200,
      dataSource: 'ASUMSI',
    },
    {
      code: 'BHN-07',
      name: 'Keju Parut',
      category: 'Topping & Pelengkap',
      unit: 'gram',
      currentStock: 1000,
      defaultOpeningStock: 1000,
      minStock: 200,
      criticalStock: 100,
      dataSource: 'ASUMSI',
    },
  ];

  const createdIngredients = {};
  for (const item of ingredientsData) {
    const ing = await prisma.ingredient.upsert({
      where: { code: item.code },
      update: {
        name: item.name,
        category: item.category,
        unit: item.unit,
        defaultOpeningStock: item.defaultOpeningStock,
        minStock: item.minStock,
        criticalStock: item.criticalStock,
        dataSource: item.dataSource,
      },
      create: {
        ...item,
        isActive: true,
      },
    });
    createdIngredients[item.name] = ing;
  }

  // 3. Seed MenuItem (40 varian menu dengan kode MNU-01 s.d. MNU-40)
  const createdMenus = {};
  for (let i = 0; i < rawData.products.length; i++) {
    const prod = rawData.products[i];
    const code = formatCode('MNU', i + 1);
    const fullName = prod.variant ? `${prod.name} (${prod.variant})` : prod.name;
    const isPriceAssumed = prod.price === null;
    const finalPrice = prod.price ?? (fullName.startsWith('Moza') ? 16000 : 13000);
    const category = mapMenuCategory(prod);
    const priceSource = isPriceAssumed ? 'ASUMSI' : 'ASLI';

    const menu = await prisma.menuItem.upsert({
      where: { code },
      update: {
        name: fullName,
        category,
        price: finalPrice,
        priceSource,
      },
      create: {
        code,
        name: fullName,
        category,
        price: finalPrice,
        isActive: true,
        priceSource,
        recipeSource: 'ASUMSI_RESEP',
      },
    });
    createdMenus[fullName] = menu;
  }

  // 4. Seed Contoh Takaran Resep (Recipe)
  const sampleRecipes = [
    { menu: 'Teh Ori (A)', ingredient: 'Daun Teh', qty: 5 },
    { menu: 'Teh Ori (A)', ingredient: 'Gula Pasir', qty: 25 },
    { menu: 'Teh Ori (A)', ingredient: 'Cup M', qty: 1 },
    { menu: 'Teh Ori (B)', ingredient: 'Daun Teh', qty: 8 },
    { menu: 'Teh Ori (B)', ingredient: 'Gula Pasir', qty: 35 },
    { menu: 'Teh Ori (B)', ingredient: 'Cup L', qty: 1 },
    { menu: 'Jasuke Ori', ingredient: 'Jagung Manis', qty: 120 },
    { menu: 'Jasuke Ori', ingredient: 'Susu Kental Manis', qty: 20 },
    { menu: 'Jasuke Ori', ingredient: 'Keju Parut', qty: 15 },
    { menu: 'Jasuke Ori', ingredient: 'Cup M', qty: 1 },
  ];

  for (const rec of sampleRecipes) {
    const menu = createdMenus[rec.menu];
    const ing = createdIngredients[rec.ingredient];
    if (menu && ing) {
      await prisma.recipe.upsert({
        where: {
          menuItemId_ingredientId: {
            menuItemId: menu.id,
            ingredientId: ing.id,
          },
        },
        update: { quantity: rec.qty },
        create: {
          menuItemId: menu.id,
          ingredientId: ing.id,
          quantity: rec.qty,
        },
      });
    }
  }

  console.log('Seeding selesai! Akun demo: owner / owner123 dan karyawan / karyawan123');
}

main()
  .catch((e) => {
    console.error('Error saat seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
