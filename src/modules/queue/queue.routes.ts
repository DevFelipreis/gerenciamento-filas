import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { sseHub } from '../realtime/sse.hub';
import { QueueService } from './queue.service';

const router = Router();
const service = new QueueService();

router.get('/snapshot', authenticate, async (req, res, next) => {
  try {
    const snapshot = await service.getQueueSnapshot(req.user!.companyId);
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

router.get('/stream', authenticate, (req, res) => {
  sseHub.addClient(req.user!.companyId, res);
});

router.post('/call-next', authenticate, authorize('OPERATOR'), async (req, res, next) => {
  try {
    const ticket = await service.callNextAndStart(req.user!.companyId, req.user!.sub);
    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/complete', authenticate, authorize('OPERATOR'), async (req, res, next) => {
  try {
    const ticket = await service.completeTicket(
      req.user!.companyId,
      req.user!.sub,
      String(req.params.id)
    );
    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/no-show', authenticate, authorize('OPERATOR'), async (req, res, next) => {
  try {
    const ticket = await service.cancelTicketAsNoShow(
      req.user!.companyId,
      req.user!.sub,
      String(req.params.id)
    );
    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

router.post('/recall', authenticate, authorize('OPERATOR'), async (req, res, next) => {
  try {
    const ticket = await service.recallCurrentTicket(req.user!.companyId, req.user!.sub);
    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

export default router;
