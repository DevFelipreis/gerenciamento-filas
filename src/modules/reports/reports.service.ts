import { TicketStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'annual';

interface ReportTicket {
  status: TicketStatus;
  isPreferential: boolean;
  startedAt: Date | null;
  finishedAt: Date | null;
  operator: {
    id: string;
    name: string;
    jobTitle: string;
    email: string;
  } | null;
}

export class ReportsService {
  private getStartDate(period: ReportPeriod): Date {
    const now = new Date();
    const start = new Date(now);

    switch (period) {
      case 'daily':
        start.setHours(0, 0, 0, 0);
        break;
      case 'weekly': {
        const day = start.getDay();
        start.setDate(start.getDate() - day);
        start.setHours(0, 0, 0, 0);
        break;
      }
      case 'monthly':
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        break;
      case 'annual':
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
        break;
    }

    return start;
  }

  async generateReport(companyId: string, period: ReportPeriod, operatorId?: string) {
    const startDate = this.getStartDate(period);

    const tickets = await (prisma as any).queueTicket.findMany({
      where: {
        companyId,
        createdAt: { gte: startDate },
        ...(operatorId ? { operatorId } : {}),
      },
      include: {
        operator: {
          select: { id: true, name: true, jobTitle: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const completed = tickets.filter((t: ReportTicket) => t.status === TicketStatus.COMPLETED);
    const cancelled = tickets.filter((t: ReportTicket) => t.status === TicketStatus.CANCELLED);
    const priorityCompleted = completed.filter((t: ReportTicket) => t.isPreferential);
    const normalCompleted = completed.filter((t: ReportTicket) => !t.isPreferential);

    // Tempo médio de atendimento em segundos
    const durations = completed
      .filter((t: ReportTicket) => t.startedAt && t.finishedAt)
      .map((t: ReportTicket) => (t.finishedAt!.getTime() - t.startedAt!.getTime()) / 1000);

    const avgServiceSeconds =
      durations.length > 0
        ? Math.round(durations.reduce((acc: number, v: number) => acc + v, 0) / durations.length)
        : 0;

    // Agrupamento por operador
    const byOperatorMap = new Map<
      string,
      {
        operatorId: string;
        operatorName: string;
        jobTitle: string;
        completed: number;
        cancelled: number;
        priorityCount: number;
        normalCount: number;
        totalSeconds: number;
        timedCount: number;
      }
    >();

    for (const t of tickets) {
      if (!t.operator) continue;
      const key = t.operator.id;
      if (!byOperatorMap.has(key)) {
        byOperatorMap.set(key, {
          operatorId: t.operator.id,
          operatorName: t.operator.name,
          jobTitle: t.operator.jobTitle,
          completed: 0,
          cancelled: 0,
          priorityCount: 0,
          normalCount: 0,
          totalSeconds: 0,
          timedCount: 0,
        });
      }

      const entry = byOperatorMap.get(key)!;
      if (t.status === TicketStatus.COMPLETED) {
        entry.completed++;
        if (t.isPreferential) entry.priorityCount++;
        else entry.normalCount++;

        if (t.startedAt && t.finishedAt) {
          entry.totalSeconds += (t.finishedAt.getTime() - t.startedAt.getTime()) / 1000;
          entry.timedCount++;
        }
      } else if (t.status === TicketStatus.CANCELLED) {
        entry.cancelled++;
      }
    }

    const byOperator = Array.from(byOperatorMap.values()).map((op) => ({
      operatorId: op.operatorId,
      operatorName: op.operatorName,
      jobTitle: op.jobTitle,
      completed: op.completed,
      cancelled: op.cancelled,
      priorityCount: op.priorityCount,
      normalCount: op.normalCount,
      avgServiceSeconds: op.timedCount > 0 ? Math.round(op.totalSeconds / op.timedCount) : 0,
    }));

    return {
      period,
      startDate,
      endDate: new Date(),
      summary: {
        totalTickets: tickets.length,
        completedCount: completed.length,
        cancelledCount: cancelled.length,
        priorityCompletedCount: priorityCompleted.length,
        normalCompletedCount: normalCompleted.length,
        avgServiceSeconds,
      },
      byOperator,
      recentTickets: tickets.slice(0, 50),
    };
  }
}
