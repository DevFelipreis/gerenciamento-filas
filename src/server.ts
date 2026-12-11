import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log('Conectado ao PostgreSQL com sucesso.');

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`Servidor FilaFácil rodando em ${env.appUrl} (porta ${env.port})`);
    });
  } catch (err) {
    console.error('Falha ao iniciar a aplicação:', err);
    process.exit(1);
  }
}

bootstrap();
