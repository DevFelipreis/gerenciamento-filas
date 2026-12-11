import dotenv from 'dotenv';

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET', 'dev_jwt_secret_change_me_in_production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  cookieSecret: process.env.COOKIE_SECRET || 'dev_cookie_secret_change_me',
  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoSenderEmail: process.env.BREVO_SENDER_EMAIL || 'no-reply@filafacil.com',
  brevoSenderName: process.env.BREVO_SENDER_NAME || 'FilaFácil',
};
