import { formatCNPJ } from '../../lib/cnpj';
import { AppError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';

export class CompaniesService {
  async getCompanyProfile(companyId: string) {
    const company = await prisma.company.findUnique({
      where: {
        id: companyId,
      },
      select: {
        id: true,
        name: true,
        cnpj: true,
        email: true,
        phone: true,
        industry: true,
        responsible: true,
        city: true,
        state: true,
        slug: true,
        createdAt: true,
      },
    });

    return company;
  }
}
