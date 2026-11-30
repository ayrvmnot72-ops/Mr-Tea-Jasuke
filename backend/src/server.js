import app from './app.js';
import env from './config/env.js';
import prisma from './config/prisma.js';

const server = app.listen(env.port, () => {
  console.log(`[SERVER] Berjalan di http://localhost:${env.port} (${env.nodeEnv})`);
});

async function shutdown(signal) {
  console.log(`\n[SERVER] Menerima sinyal ${signal}, menutup koneksi...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));