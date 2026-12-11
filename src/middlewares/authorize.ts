import { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors';
import { UserRole } from '../types/express';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Não autenticado.', 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Acesso negado: você não tem permissão para este recurso.', 403));
      return;
    }

    next();
  };
}
