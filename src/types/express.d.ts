export type UserRole = 'ADMIN' | 'OPERATOR';

export interface AuthPayload {
  sub: string;
  role: UserRole;
  companyId: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}
