import { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import {
  forgotPasswordSchema,
  loginSchema,
  registerCompanySchema,
  resendCodeSchema,
  resetPasswordSchema,
  validateSchema,
  verifyRegistrationSchema,
} from './auth.schemas';
import { AuthService } from './auth.service';

const authService = new AuthService();

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const data = validateSchema(registerCompanySchema, req.body);
      const result = await authService.registerCompany(data);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  async verifyEmail(req: Request, res: Response, next: NextFunction) {
    try {
      const data = validateSchema(verifyRegistrationSchema, req.body);
      const result = await authService.verifyCompanyRegistration(data.email, data.code);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  async resendCode(req: Request, res: Response, next: NextFunction) {
    try {
      const data = validateSchema(resendCodeSchema, req.body);
      const result = await authService.resendRegistrationCode(data.email);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const data = validateSchema(loginSchema, req.body);
      const result = await authService.login(data);

      res.cookie('auth_token', result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.nodeEnv === 'production',
        maxAge: 12 * 60 * 60 * 1000,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      if (req.user) {
        await authService.logout(req.user);
      }
      res.clearCookie('auth_token');
      res.json({ message: 'Sessão encerrada com sucesso.' });
    } catch (err) {
      next(err);
    }
  }

  async me(req: Request, res: Response) {
    res.json({ user: req.user });
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const data = validateSchema(forgotPasswordSchema, req.body);
      const result = await authService.requestPasswordReset(data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const data = validateSchema(resetPasswordSchema, req.body);
      const result = await authService.resetPassword(data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}
