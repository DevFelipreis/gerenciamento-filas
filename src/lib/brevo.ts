import { env } from '../config/env';

interface SendEmailOptions {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
}

export async function sendTransactionalEmail(options: SendEmailOptions): Promise<void> {
  if (!env.brevoApiKey || env.brevoApiKey.startsWith('xkeysib-sua-chave')) {
    console.warn(`[BREVO MOCK] E-mail para ${options.toEmail} | Assunto: ${options.subject}`);
    console.warn(`[BREVO MOCK] Conteúdo HTML:\n${options.htmlContent}`);
    return;
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': env.brevoApiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        name: env.brevoSenderName,
        email: env.brevoSenderEmail,
      },
      to: [
        {
          email: options.toEmail,
          name: options.toName || options.toEmail,
        },
      ],
      subject: options.subject,
      htmlContent: options.htmlContent,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Erro na API da Brevo:', response.status, errorText);
    throw new Error('Falha ao enviar e-mail de verificação via Brevo.');
  }
}

export async function sendVerificationCodeEmail(params: {
  toEmail: string;
  toName: string;
  code: string;
  purposeLabel: string;
}): Promise<void> {
  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #0f172a; margin-top: 0;">${params.purposeLabel}</h2>
      <p style="color: #334155; font-size: 15px;">Olá, <strong>${params.toName}</strong>!</p>
      <p style="color: #334155; font-size: 15px;">Use o código de segurança abaixo para continuar. Ele expira em <strong>15 minutos</strong>:</p>
      <div style="background: #f1f5f9; padding: 16px; text-align: center; border-radius: 8px; margin: 20px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #2563eb;">${params.code}</span>
      </div>
      <p style="color: #64748b; font-size: 13px;">Se você não solicitou este código, ignore este e-mail com segurança.</p>
    </div>
  `;

  await sendTransactionalEmail({
    toEmail: params.toEmail,
    toName: params.toName,
    subject: `${params.code} é o seu código - ${params.purposeLabel}`,
    htmlContent,
  });
}
