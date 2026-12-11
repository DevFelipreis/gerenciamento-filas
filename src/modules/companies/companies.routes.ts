import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { CompaniesService } from './companies.service';

const router = Router();
const service = new CompaniesService();

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const company = await service.getCompanyProfile(req.user!.companyId);
    res.json({ company });
  } catch (err) {
    next(err);
  }
});

export default router;
