import { TicketStatus } from '@prisma/client';
import { AppError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { sseHub } from '../realtime/sse.hub';

export class QueueService {

  async recallCurrentTicket(companyId: string, operatorId: string) {
    const currentTicket = await prisma.ticket.findFirst({
      where: {
        companyId,
        operatorId,
        status: { in: [TicketStatus.CALLED, TicketStatus.IN_PROGRESS] },
      },
      orderBy: { calledAt: 'desc' },
    });

    if (!currentTicket) {
      throw new AppError('Nenhuma senha em atendimento para chamar novamente.', 404);
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id: currentTicket.id },
      data: { calledAt: new Date() },
      include: {
        company: { select: { slug: true } },
        operator: {
          select: { id: true, name: true, counterName: true, jobTitle: true },
        },
      },
    });

    sseHub.broadcast(companyId, 'queue_updated', {
      reason: 'ticket_recalled',
      ticketId: updatedTicket.id,
      calledAt: updatedTicket.calledAt,
    });

    if (updatedTicket.company?.slug) {
      sseHub.broadcast(updatedTicket.company.slug, 'queue_updated', {
        reason: 'ticket_recalled',
        ticketId: updatedTicket.id,
        calledAt: updatedTicket.calledAt,
      });
    }

    return updatedTicket;
  }
  /**
   * Calcula o próximo cliente da fila respeitando a regra:
   * A cada 2 atendimentos normais, 1 preferencial é chamado.
   * Fallback automático caso uma das filas (preferencial ou normal) esteja vazia.
   */
  async callNextAndStart(companyId: string, operatorId: string) {
    const ticket = await prisma.$transaction(async (tx) => {
      const operator = await tx.operator.findFirst({
        where: { id: operatorId, companyId, isActive: true },
      });

      if (!operator) {
        throw new AppError('Operador não encontrado ou inativo.', 404);
      }

      if (!operator.counterName || !operator.counterName.trim()) {
        throw new AppError(
          'Defina o número/nome do seu guichê antes de chamar o próximo cliente.',
          400
        );
      }

      const activeTicket = await tx.ticket.findFirst({
        where: {
          companyId,
          operatorId,
          status: { in: [TicketStatus.CALLED, TicketStatus.IN_PROGRESS] },
        },
      });

      if (activeTicket) {
        throw new AppError(
          `Você já está atendendo ${activeTicket.customerName}. Conclua ou marque desistência antes de chamar o próximo.`,
          400
        );
      }

      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { normalStreak: true },
      });

      if (!company) {
        throw new AppError('Empresa não encontrada.', 404);
      }

      const nextPriority = await tx.ticket.findFirst({
        where: { companyId, status: TicketStatus.WAITING, isPreferential: true },
        orderBy: { createdAt: 'asc' },
      });

      const nextNormal = await tx.ticket.findFirst({
        where: { companyId, status: TicketStatus.WAITING, isPreferential: false },
        orderBy: { createdAt: 'asc' },
      });

      if (!nextPriority && !nextNormal) {
        throw new AppError('Não há clientes aguardando na fila no momento.', 404);
      }

      const shouldCallPriority = company.normalStreak >= 2;
      let chosen = null;
      let nextCounter = company.normalStreak;

      if (shouldCallPriority) {
        if (nextPriority) {
          chosen = nextPriority;
          nextCounter = 0;
        } else {
          chosen = nextNormal!;
          nextCounter = company.normalStreak + 1;
        }
      } else {
        if (nextNormal) {
          chosen = nextNormal;
          nextCounter = company.normalStreak + 1;
        } else {
          chosen = nextPriority!;
          nextCounter = 0;
        }
      }

      const now = new Date();

      const updatedTicket = await tx.ticket.update({
        where: { id: chosen.id },
        data: {
          status: TicketStatus.IN_PROGRESS,
          operatorId: operator.id,
          counterName: operator.counterName,
          calledAt: now,
        },
        include: {
          operator: {
            select: { id: true, name: true, counterName: true, jobTitle: true },
          },
        },
      });

      await tx.company.update({
        where: { id: companyId },
        data: { normalStreak: nextCounter },
      });

      await tx.operator.update({
        where: { id: operator.id },
        data: { isOnline: true, lastLoginAt: now },
      });

      return updatedTicket;
    });

    sseHub.broadcast(companyId, 'queue_updated', {
      reason: 'ticket_started',
      ticketId: ticket.id,
    });

    return ticket;
  }

  async completeTicket(companyId: string, operatorId: string, ticketId: string) {
    const ticket = await prisma.ticket.findFirst({
      where: {
        id: ticketId,
        companyId,
        operatorId,
        status: { in: [TicketStatus.CALLED, TicketStatus.IN_PROGRESS] },
      },
    });

    if (!ticket) {
      throw new AppError('Atendimento ativo não encontrado para este operador.', 404);
    }

    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: TicketStatus.COMPLETED,
        finishedAt: new Date(),
      },
    });

    sseHub.broadcast(companyId, 'queue_updated', {
      reason: 'ticket_completed',
      ticketId: updated.id,
    });

    return updated;
  }

  async cancelTicketAsNoShow(companyId: string, operatorId: string, ticketId: string) {
    const ticket = await prisma.ticket.findFirst({
      where: {
        id: ticketId,
        companyId,
        operatorId,
        status: { in: [TicketStatus.WAITING, TicketStatus.CALLED, TicketStatus.IN_PROGRESS] },
      },
    });

    if (!ticket) {
      throw new AppError('Atendimento não encontrado.', 404);
    }

    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: TicketStatus.CANCELLED,
        finishedAt: new Date(),
      },
    });

    sseHub.broadcast(companyId, 'queue_updated', {
      reason: 'ticket_cancelled',
      ticketId: updated.id,
    });

    return updated;
  }

  async getQueueSnapshot(companyId: string) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [waiting, inProgress, finishedToday, operators, company] = await Promise.all([
      prisma.ticket.findMany({
        where: { companyId, status: TicketStatus.WAITING },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.ticket.findMany({
        where: {
          companyId,
          status: { in: [TicketStatus.CALLED, TicketStatus.IN_PROGRESS] },
        },
        include: {
          operator: {
            select: { id: true, name: true, counterName: true, jobTitle: true },
          },
        },
        orderBy: { calledAt: 'desc' },
      }),
      prisma.ticket.findMany({
        where: {
          companyId,
          status: { in: [TicketStatus.COMPLETED, TicketStatus.CANCELLED] },
          finishedAt: { gte: startOfToday },
        },
        include: {
          operator: {
            select: { id: true, name: true, counterName: true },
          },
        },
        orderBy: { finishedAt: 'desc' },
        take: 30,
      }),
      prisma.operator.findMany({
        where: { companyId, isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          jobTitle: true,
          counterName: true,
          isOnline: true,
          lastLoginAt: true,
        },
        orderBy: { name: 'asc' },
      }),
      prisma.company.findUnique({
        where: { id: companyId },
        select: {
          id: true,
          name: true,
          slug: true,
          normalStreak: true,
        },
      }),
    ]);

    const orderedWaiting = this.previewOrderedQueue(waiting, company?.normalStreak ?? 0);

    return {
      company,
      inProgress,
      waiting: orderedWaiting,
      finishedToday,
      operators,
      stats: {
        waitingTotal: waiting.length,
        waitingPriority: waiting.filter((t) => t.isPreferential).length,
        waitingNormal: waiting.filter((t) => !t.isPreferential).length,
        inProgressTotal: inProgress.length,
        completedTodayTotal: finishedToday.filter((t) => t.status === TicketStatus.COMPLETED).length,
        cancelledTodayTotal: finishedToday.filter((t) => t.status === TicketStatus.CANCELLED).length,
      },
    };
  }

  /**
   * Ordena a lista de espera na ordem exata em que serão chamados (2 normais : 1 preferencial)
   * para visualização no painel e no monitor.
   */
  private previewOrderedQueue<
    T extends { id: string; isPreferential: boolean; createdAt: Date }
  >(waiting: T[], initialNormalCounter: number): T[] {
    const priorities = waiting.filter((t) => t.isPreferential);
    const normals = waiting.filter((t) => !t.isPreferential);
    const result: T[] = [];
    let counter = initialNormalCounter;

    while (priorities.length > 0 || normals.length > 0) {
      if (counter >= 2) {
        if (priorities.length > 0) {
          result.push(priorities.shift()!);
          counter = 0;
        } else if (normals.length > 0) {
          result.push(normals.shift()!);
          counter++;
        }
      } else {
        if (normals.length > 0) {
          result.push(normals.shift()!);
          counter++;
        } else if (priorities.length > 0) {
          result.push(priorities.shift()!);
          counter = 0;
        }
      }
    }

    return result;
  }
}


