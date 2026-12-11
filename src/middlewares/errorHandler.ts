import { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      details: err.details ?? null,
    });
    return;
  }

  console.error('Erro interno não tratado:', err);
  res.status(500).json({
    error: 'Erro interno no servidor. Tente novamente em instantes.',
  });
}
