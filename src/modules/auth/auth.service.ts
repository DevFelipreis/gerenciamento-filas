import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { sendVerificationCodeEmail } from '../../lib/brevo';
import { comparePassword, generateNumericCode, hashCode, hashPassword } from '../../lib/crypto';
import { AppError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { AuthPayload } from '../../types/express';

const VerificationPurpose = {
  REGISTER_COMPANY: 'REGISTER_COMPANY',
  RESET_PASSWORD_ADMIN: 'RESET_PASSWORD_ADMIN',
  RESET_PASSWORD_OPERATOR: 'RESET_PASSWORD_OPERATOR',
} as const;

type VerificationPurpose = (typeof VerificationPurpose)[keyof typeof VerificationPurpose];

function buildSlug(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 30);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${clean || 'empresa'}-${suffix}`;
}

export class AuthService {
  async registerCompany(input: {
    name: string;
    cnpj: string;
    email: string;
    phone: string;
    industry: string;
    responsible?: string | null;
    city?: string | null;
    state?: string | null;
    password: string;
  }) {
    const existingByCnpj = await prisma.company.findUnique({ where: { cnpj: input.cnpj } });
    if (existingByCnpj && existingByCnpj.isVerified) {
      throw new AppError('Já existe uma empresa verificada cadastrada com este CNPJ.', 409);
    }

    const existingByEmail = await prisma.company.findUnique({ where: { email: input.email } });
    if (existingByEmail && existingByEmail.isVerified) {
      throw new AppError('Já existe uma empresa verificada cadastrada com este e-mail.', 409);
    }

    const passwordHash = await hashPassword(input.password);

    let company;
    if (existingByEmail && !existingByEmail.isVerified) {
      company = await prisma.company.update({
        where: { id: existingByEmail.id },
        data: {
          name: input.name,
          cnpj: input.cnpj,
          industry: input.industry,
          phone: input.phone,
          responsible: input.responsible || '',
          city: input.city || '',
          state: input.state || '',
          passwordHash,
        },
      });
    } else if (existingByCnpj && !existingByCnpj.isVerified) {
      company = await prisma.company.update({
        where: { id: existingByCnpj.id },
        data: {
          name: input.name,
          email: input.email,
          industry: input.industry,
          phone: input.phone,
          responsible: input.responsible || '',
          city: input.city || '',
          state: input.state || '',
          passwordHash,
        },
      });
    } else {
      company = await prisma.company.create({
        data: {
          name: input.name,
          cnpj: input.cnpj,
          email: input.email,
          industry: input.industry,
          phone: input.phone,
          responsible: input.responsible || '',
          city: input.city || '',
          state: input.state || '',
          passwordHash,
          slug: buildSlug(input.name),
        },
      });
    }

    await this.issueCode({
      companyId: company.id,
      targetEmail: company.email,
      recipientName: company.name,
      purpose: VerificationPurpose.REGISTER_COMPANY,
      purposeLabel: 'Ativação de Conta da Empresa',
    });

    return {
      message: 'Cadastro iniciado! Enviamos um código de 6 dígitos para o e-mail da empresa.',
      email: company.email,
    };
  }

  async verifyCompanyRegistration(email: string, code: string) {
    const company = await prisma.company.findUnique({ where: { email } });
    if (!company) {
      throw new AppError('Empresa não encontrada para este e-mail.', 404);
    }

    if (company.isVerified) {
      return { message: 'Esta empresa já está verificada. Você já pode fazer login.' };
    }

    await this.consumeCode({
      targetEmail: email,
      purpose: VerificationPurpose.REGISTER_COMPANY,
      code,
    });

    await prisma.company.update({
      where: { id: company.id },
      data: { isVerified: true },
    });

    return { message: 'Conta ativada com sucesso! Agora você já pode entrar no sistema.' };
  }

  async resendRegistrationCode(email: string) {
    const company = await prisma.company.findUnique({ where: { email } });
    if (!company) {
      throw new AppError('Empresa não encontrada.', 404);
    }
    if (company.isVerified) {
      throw new AppError('Esta conta já está ativada.', 400);
    }

    await this.issueCode({
      companyId: company.id,
      targetEmail: company.email,
      recipientName: company.name,
      purpose: VerificationPurpose.REGISTER_COMPANY,
      purposeLabel: 'Reenvio de Código - Ativação de Conta',
    });

    return { message: 'Novo código enviado para o e-mail cadastrado.' };
  }

  async login(input: {
    hasDomain: boolean;
    email: string;
    domainEmail?: string | null;
    password: string;
  }) {
    if (!input.hasDomain) {
      const company = await prisma.company.findUnique({ where: { email: input.email } });
      if (!company) {
        throw new AppError('E-mail ou senha inválidos.', 401);
      }

      if (!company.isVerified) {
        throw new AppError(
          'Conta ainda não ativada. Verifique o código enviado para o e-mail da empresa.',
          403
        );
      }

      const validPassword = await comparePassword(input.password, company.passwordHash);
      if (!validPassword) {
        throw new AppError('E-mail ou senha inválidos.', 401);
      }

      const payload: AuthPayload = {
        sub: company.id,
        role: 'ADMIN',
        companyId: company.id,
        email: company.email,
        name: company.name,
      };

      const token = jwt.sign(payload, env.jwtSecret, {
        expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
      });

      return { token, user: payload };
    }

    // Login de Operador ("Tenho domínio")
    const company = await prisma.company.findUnique({
      where: { email: input.domainEmail || '' },
    });

    if (!company || !company.isVerified) {
      throw new AppError('Domínio da empresa não encontrado ou inativo.', 401);
    }

    const operator = await prisma.operator.findUnique({
      where: {
        companyId_email: {
          companyId: company.id,
          email: input.email,
        },
      },
    });

    if (!operator || !operator.isActive) {
      throw new AppError('Operador não encontrado ou desativado.', 401);
    }

    const validPassword = await comparePassword(input.password, operator.passwordHash);
    if (!validPassword) {
      throw new AppError('Credenciais de operador inválidas.', 401);
    }

    await prisma.operator.update({
      where: { id: operator.id },
      data: { isOnline: true, lastLoginAt: new Date() },
    });

    const payload: AuthPayload = {
      sub: operator.id,
      role: 'OPERATOR',
      companyId: company.id,
      email: operator.email,
      name: operator.name,
    };

    const token = jwt.sign(payload, env.jwtSecret, {
      expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });

    return { token, user: payload };
  }

  async logout(user: AuthPayload) {
    if (user.role === 'OPERATOR') {
      await prisma.operator.updateMany({
        where: { id: user.sub, companyId: user.companyId },
        data: { isOnline: false },
      });
    }
  }

  async requestPasswordReset(input: {
    hasDomain: boolean;
    email: string;
    domainEmail?: string | null;
  }) {
    if (!input.hasDomain) {
      const company = await prisma.company.findUnique({ where: { email: input.email } });
      if (company) {
        await this.issueCode({
          companyId: company.id,
          targetEmail: company.email,
          recipientName: company.name,
          purpose: VerificationPurpose.RESET_PASSWORD_ADMIN,
          purposeLabel: 'Recuperação de Senha (Administrador)',
        });
      }
      return {
        message: 'Se o e-mail estiver cadastrado, enviamos um código de recuperação para ele.',
      };
    }

    const company = await prisma.company.findUnique({
      where: { email: input.domainEmail || '' },
    });
    if (company) {
      const operator = await prisma.operator.findUnique({
        where: { companyId_email: { companyId: company.id, email: input.email } },
      });
      if (operator && operator.isActive) {
        await this.issueCode({
          companyId: company.id,
          targetEmail: operator.email,
          recipientName: operator.name,
          purpose: VerificationPurpose.RESET_PASSWORD_OPERATOR,
          purposeLabel: 'Recuperação de Senha (Operador)',
        });
      }
    }

    return {
      message: 'Se os dados estiverem corretos, enviamos um código de recuperação por e-mail.',
    };
  }

  async resetPassword(input: {
    hasDomain: boolean;
    email: string;
    domainEmail?: string | null;
    code: string;
    newPassword: string;
  }) {
    const newHash = await hashPassword(input.newPassword);

    if (!input.hasDomain) {
      const company = await prisma.company.findUnique({ where: { email: input.email } });
      if (!company) {
        throw new AppError('Código inválido ou expirado.', 400);
      }

      await this.consumeCode({
        targetEmail: company.email,
        purpose: VerificationPurpose.RESET_PASSWORD_ADMIN,
        code: input.code,
      });

      await prisma.company.update({
        where: { id: company.id },
        data: { passwordHash: newHash, isVerified: true },
      });

      return { message: 'Senha do administrador redefinida com sucesso!' };
    }

    const company = await prisma.company.findUnique({
      where: { email: input.domainEmail || '' },
    });
    if (!company) {
      throw new AppError('Domínio ou código inválido.', 400);
    }

    const operator = await prisma.operator.findUnique({
      where: { companyId_email: { companyId: company.id, email: input.email } },
    });
    if (!operator) {
      throw new AppError('Operador ou código inválido.', 400);
    }

    await this.consumeCode({
      targetEmail: operator.email,
      purpose: VerificationPurpose.RESET_PASSWORD_OPERATOR,
      code: input.code,
    });

    await prisma.operator.update({
      where: { id: operator.id },
      data: { passwordHash: newHash },
    });

    return { message: 'Senha do operador redefinida com sucesso!' };
  }

  private async issueCode(params: {
    companyId: string;
    targetEmail: string;
    recipientName: string;
    purpose: VerificationPurpose;
    purposeLabel: string;
  }) {
    await prisma.verificationCode.updateMany({
      where: {
        companyId: params.companyId,
        purpose: params.purpose as never,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    const plainCode = generateNumericCode(6);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.verificationCode.create({
      data: {
        companyId: params.companyId,
        purpose: params.purpose as never,
        codeHash: hashCode(plainCode),
        expiresAt,
      },
    });

    await sendVerificationCodeEmail({
      toEmail: params.targetEmail,
      toName: params.recipientName,
      code: plainCode,
      purposeLabel: params.purposeLabel,
    });
  }

  private async consumeCode(params: {
    targetEmail: string;
    purpose: VerificationPurpose;
    code: string;
  }) {
    const company = await prisma.company.findUnique({
      where: { email: params.targetEmail },
      select: { id: true },
    });

    if (!company) {
      throw new AppError('Código de verificação inválido ou expirado.', 400);
    }

    const record = await prisma.verificationCode.findFirst({
      where: {
        companyId: company.id,
        purpose: params.purpose as never,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record || record.codeHash !== hashCode(params.code)) {
      throw new AppError('Código de verificação inválido ou expirado.', 400);
    }

    await prisma.verificationCode.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
  }
}