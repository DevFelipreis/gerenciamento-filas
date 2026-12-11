import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { validateSchema } from '../auth/auth.schemas';
import {
  createOperatorSchema,
  toggleOperatorStatusSchema,
  updateDeskSchema,
} from './operators.schemas';
import { OperatorsService } from './operators.service';

const router = Router();
const service = new OperatorsService();

// Rotas do ADM da empresa
router.get('/', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    const operators = await service.listByCompany(req.user!.companyId);
    res.json({ operators });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    const data = validateSchema(createOperatorSchema, req.body);
    const operator = await service.createOperator(req.user!.companyId, data);
    res.status(201).json({ operator });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    const data = validateSchema(toggleOperatorStatusSchema, req.body);
    const operator = await service.setActiveStatus(
      req.user!.companyId,
      String(req.params.id),
      data.isActive
    );
    res.json({ operator });
  } catch (err) {
    next(err);
  }
});

// Rotas do próprio Operador
router.get('/me', authenticate, authorize('OPERATOR'), async (req, res, next) => {
  try {
    const operator = await service.getOperatorProfile(req.user!.companyId, req.user!.sub);
    res.json({ operator });
  } catch (err) {
    next(err);
  }
});

router.patch('/me/desk', authenticate, authorize('OPERATOR'), async (req, res, next) => {
  try {
    const data = validateSchema(updateDeskSchema, req.body);
    const operator = await service.updateOwnDesk(
      req.user!.companyId,
      req.user!.sub,
      data.desk
    );
    res.json({ operator });
  } catch (err) {
    next(err);
  }
});

export default router;
