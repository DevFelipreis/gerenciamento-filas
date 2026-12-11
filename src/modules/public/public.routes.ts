import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { QueueService } from '../queue/queue.service';
import { sseHub } from '../realtime/sse.hub';

const router = Router();
const queueService = new QueueService();

class AppError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'AppError';
  }
}

function validateCheckin(body: unknown) {
  if (!body || typeof body !== 'object') {
    throw new AppError('Dados do check-in inválidos.', 400);
  }

  const input = body as { customerName?: unknown; isPreferential?: unknown };
  if (typeof input.customerName !== 'string') {
    throw new AppError('Informe o nome do cliente.', 400);
  }

  const customerName = input.customerName.trim();
  if (customerName.length < 2) {
    throw new AppError('Informe o nome do cliente.', 400);
  }

  if (input.isPreferential !== undefined && typeof input.isPreferential !== 'boolean') {
    throw new AppError('O campo isPreferential deve ser booleano.', 400);
  }

  return {
    customerName,
    isPreferential: input.isPreferential ?? false,
  };
}

async function resolveCompanyBySlug(slug: string) {
  if (!slug || slug === 'undefined' || slug === 'null') {
    throw new AppError('Slug da empresa inválido ou não informado.', 400);
  }

  const company = await prisma.company.findUnique({
    where: {
      slug,
    },
    select: {
      id: true,
      name: true,
      industry: true,
      slug: true,
      isVerified: true,
    },
  });

  if (!company) {
    throw new AppError('Empresa não encontrada.', 404);
  }

  if (!company.isVerified) {
    throw new AppError('Esta empresa ainda não verificou o cadastro.', 403);
  }

  return company;
}

// Dados públicos da empresa (Totem e Monitor)
router.get('/:slug', async (req, res, next) => {
  try {
    const company = await resolveCompanyBySlug(String(req.params.slug));
    res.json({ company });
  } catch (err) {
    next(err);
  }
});

// Totem: entrada do cliente na fila
router.post('/:slug/checkin', async (req, res, next) => {
  try {
    const company = await resolveCompanyBySlug(String(req.params.slug));
    const data = validateCheckin(req.body);

    const ticket = await prisma.ticket.create({
      data: {
        companyId: company.id,
        customerName: data.customerName,
        isPreferential: data.isPreferential,
        status: 'WAITING',
      },
      select: {
        id: true,
        customerName: true,
        isPreferential: true,
        status: true,
        createdAt: true,
      },
    });

    sseHub.broadcast(company.id, 'queue_updated', {
      reason: 'customer_checkin',
      ticketId: ticket.id,
    });

    res.status(201).json({
      company: {
        name: company.name,
        industry: company.industry,
        slug: company.slug,
      },
      ticket,
    });
  } catch (err) {
    next(err);
  }
});

// Monitor & Totem: estado público da fila
router.get('/:slug/state', async (req, res, next) => {
  try {
    const company = await resolveCompanyBySlug(String(req.params.slug));
    const snapshot = await queueService.getQueueSnapshot(company.id);

    res.json({
      company: {
        name: company.name,
        industry: company.industry,
        slug: company.slug,
      },
      inProgress: snapshot.inProgress.map((t: any) => ({
        id: t.id,
        customerName: t.customerName,
        isPreferential: t.isPreferential,
        status: t.status,
        counterName: t.counterName ?? t.operator?.counterName ?? null,
        operatorName: t.operator?.name ?? null,
        calledAt: t.calledAt,
      })),
      waiting: snapshot.waiting.map((t: any) => ({
        id: t.id,
        customerName: t.customerName,
        isPreferential: t.isPreferential,
        status: t.status,
        createdAt: t.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Stream SSE público em tempo real (Monitor)
router.get('/:slug/stream', async (req, res, next) => {
  try {
    const company = await resolveCompanyBySlug(String(req.params.slug));
    sseHub.addClient(company.id, res);
  } catch (err) {
    next(err);
  }
});

export default router;