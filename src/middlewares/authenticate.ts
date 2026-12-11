import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../lib/errors';
import { AuthPayload } from '../types/express';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const cookieToken = req.cookies?.auth_token as string | undefined;
    const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;

    const token = bearerToken || cookieToken || queryToken;

    if (!token) {
      throw new AppError('Não autenticado. Faça login para continuar.', 401);
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AuthPayload;
    req.user = decoded;
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('Sessão inválida ou expirada. Faça login novamente.', 401));
  }
}
