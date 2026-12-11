import { Router } from 'express';
import Joi from 'joi';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { validateSchema } from '../auth/auth.schemas';
import { ReportPeriod, ReportsService } from './reports.service';

const router = Router();
const service = new ReportsService();

const querySchema = Joi.object({
  period: Joi.string().valid('daily', 'weekly', 'monthly', 'annual').default('daily'),
  operatorId: Joi.string().uuid().optional().allow('', null),
});

router.get('/', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    const query = validateSchema(querySchema, req.query);
    const report = await service.generateReport(
      req.user!.companyId,
      query.period as ReportPeriod,
      query.operatorId || undefined
    );
    res.json(report);
  } catch (err) {
    next(err);
  }
});

export default router;
