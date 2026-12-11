import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import path from 'path';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import authRoutes from './modules/auth/auth.routes';
import companiesRoutes from './modules/companies/companies.routes';
import operatorsRoutes from './modules/operators/operators.routes';
import publicRoutes from './modules/public/public.routes';
import queueRoutes from './modules/queue/queue.routes';
import reportsRoutes from './modules/reports/reports.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(env.cookieSecret));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/companies', companiesRoutes);
  app.use('/api/operators', operatorsRoutes);
  app.use('/api/queue', queueRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/public', publicRoutes);

  // Frontend estático
  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir));

  app.use(errorHandler);

  return app;
}
