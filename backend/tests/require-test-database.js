const configuredUrl = process.env.DATABASE_URL;
if (!configuredUrl) {
  throw new Error('Test integrasi perlu DATABASE_URL ke database khusus dengan nama berakhiran _test.');
}

const databaseName = new URL(configuredUrl).pathname.replace(/^\//, '').split('/')[0];
if (!databaseName.endsWith('_test')) {
  throw new Error(
    `Test integrasi dibatalkan: database "${databaseName}" bukan database khusus test (*_test).`,
  );
}
