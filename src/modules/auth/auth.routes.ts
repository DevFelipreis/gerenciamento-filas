import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { AuthController } from './auth.controller';

const router = Router();
const controller = new AuthController();

router.post('/register', (req, res, next) => controller.register(req, res, next));
router.post('/verify-email', (req, res, next) => controller.verifyEmail(req, res, next));
router.post('/resend-code', (req, res, next) => controller.resendCode(req, res, next));
router.post('/login', (req, res, next) => controller.login(req, res, next));
router.post('/logout', authenticate, (req, res, next) => controller.logout(req, res, next));
router.get('/me', authenticate, (req, res) => controller.me(req, res));
router.post('/forgot-password', (req, res, next) => controller.forgotPassword(req, res, next));
router.post('/reset-password', (req, res, next) => controller.resetPassword(req, res, next));

export default router;
