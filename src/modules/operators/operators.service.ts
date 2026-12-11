import { hashPassword } from '../../lib/crypto';
import { AppError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { sseHub } from '../realtime/sse.hub';

export class OperatorsService {
  async listByCompany(companyId: string) {
    return prisma.operator.findMany({
      where: {
        companyId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        jobTitle: true,
        counterName: true,
        isOnline: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });
  }

  async createOperator(
    companyId: string,
    input: { name: string; email: string; jobTitle: string; password: string }
  ) {
    const existing = await prisma.operator.findUnique({
      where: { companyId_email: { companyId, email: input.email } },
    });

    if (existing) {
      throw new AppError('Já existe um operador cadastrado com este e-mail nesta empresa.', 409);
    }

    const passwordHash = await hashPassword(input.password);

    const operator = await prisma.operator.create({
      data: {
        companyId,
        name: input.name,
        email: input.email,
        jobTitle: input.jobTitle,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        jobTitle: true,
        counterName: true,
        isOnline: true,
        isActive: true,
        createdAt: true,
      },
    });

    sseHub.broadcast(companyId, 'queue_updated', { reason: 'operator_created' });
    return operator;
  }

  async setActiveStatus(companyId: string, operatorId: string, isActive: boolean) {
    const operator = await prisma.operator.findFirst({
      where: { id: operatorId, companyId },
    });
    if (!operator) {
      throw new AppError('Operador não encontrado.', 404);
    }

    const updated = await prisma.operator.update({
      where: { id: operator.id },
      data: { isActive, isOnline: isActive ? operator.isOnline : false },
      select: {
        id: true,
        name: true,
        email: true,
        jobTitle: true,
        counterName: true,
        isOnline: true,
        isActive: true,
      },
    });

    sseHub.broadcast(companyId, 'queue_updated', { reason: 'operator_status_changed' });
    return updated;
  }

  async getOperatorProfile(companyId: string, operatorId: string) {
    const operator = await prisma.operator.findFirst({
      where: { id: operatorId, companyId },
      select: {
        id: true,
        name: true,
        email: true,
        jobTitle: true,
        counterName: true,
        isOnline: true,
        isActive: true,
      },
    });

    if (!operator) {
      throw new AppError('Operador não encontrado.', 404);
    }

    return operator;
  }

  async updateOwnDesk(companyId: string, operatorId: string, desk: string) {
    const operator = await prisma.operator.findFirst({
      where: { id: operatorId, companyId },
    });

    if (!operator) {
      throw new AppError('Operador não encontrado.', 404);
    }

    const updated = await prisma.operator.update({
      where: { id: operator.id },
      data: { counterName: desk, isOnline: true },
      select: {
        id: true,
        name: true,
        email: true,
        jobTitle: true,
        counterName: true,
        isOnline: true,
      },
    });

    sseHub.broadcast(companyId, 'queue_updated', { reason: 'desk_updated' });
    return updated;
  }
}
