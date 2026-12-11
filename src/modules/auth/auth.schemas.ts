import Joi from 'joi';
import { isValidCNPJ, normalizeDigits } from '../../lib/cnpj';

export const strongPasswordSchema = Joi.string()
  .min(8)
  .max(72)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/)
  .required()
  .messages({
    'string.min': 'A senha deve ter no mínimo 8 caracteres.',
    'string.max': 'A senha deve ter no máximo 72 caracteres.',
    'string.pattern.base':
      'A senha deve conter pelo menos 1 letra maiúscula, 1 minúscula, 1 número e 1 caractere especial.',
    'any.required': 'A senha é obrigatória.',
  });

const cnpjSchema = Joi.string()
  .required()
  .custom((value, helpers) => {
    const digits = normalizeDigits(value);
    if (!isValidCNPJ(digits)) {
      return helpers.error('any.invalid');
    }
    return digits;
  })
  .messages({
    'any.invalid': 'CNPJ inválido. Verifique os dígitos informados.',
    'any.required': 'O CNPJ é obrigatório.',
  });

const phoneSchema = Joi.string()
  .required()
  .custom((value, helpers) => {
    const digits = normalizeDigits(value);
    if (digits.length < 10 || digits.length > 11) {
      return helpers.error('any.invalid');
    }
    return digits;
  })
  .messages({
    'any.invalid': 'Telefone inválido. Informe DDD + número (10 ou 11 dígitos).',
    'any.required': 'O telefone é obrigatório.',
  });

export const registerCompanySchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required().messages({
    'string.min': 'O nome da empresa deve ter pelo menos 2 caracteres.',
    'any.required': 'O nome da empresa é obrigatório.',
  }),
  cnpj: cnpjSchema,
  email: Joi.string().trim().lowercase().email().required().messages({
    'string.email': 'Informe um e-mail corporativo válido.',
    'any.required': 'O e-mail da empresa é obrigatório.',
  }),
  phone: phoneSchema,
  industry: Joi.string().trim().min(2).max(80).required().messages({
    'any.required': 'O ramo da empresa é obrigatório.',
  }),
  responsible: Joi.string().trim().min(2).max(100).optional().allow('', null),
  city: Joi.string().trim().min(2).max(80).optional().allow('', null),
  state: Joi.string().trim().length(2).uppercase().optional().allow('', null),
  password: strongPasswordSchema,
});

export const verifyRegistrationSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  code: Joi.string().trim().length(6).pattern(/^\d{6}$/).required().messages({
    'string.length': 'O código deve ter 6 dígitos.',
    'string.pattern.base': 'O código deve conter apenas números.',
  }),
});

export const resendCodeSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
});

export const loginSchema = Joi.object({
  hasDomain: Joi.boolean().default(false),
  email: Joi.string().trim().lowercase().email().required().messages({
    'string.email': 'Informe um e-mail válido.',
    'any.required': 'O e-mail é obrigatório.',
  }),
  domainEmail: Joi.when('hasDomain', {
    is: true,
    then: Joi.string().trim().lowercase().email().required().messages({
      'string.email': 'Informe o e-mail da empresa (domínio) válido.',
      'any.required': 'O e-mail da empresa (domínio) é obrigatório para operadores.',
    }),
    otherwise: Joi.string().optional().allow('', null),
  }),
  password: Joi.string().required().messages({
    'any.required': 'A senha é obrigatória.',
  }),
});

export const forgotPasswordSchema = Joi.object({
  hasDomain: Joi.boolean().default(false),
  email: Joi.string().trim().lowercase().email().required(),
  domainEmail: Joi.when('hasDomain', {
    is: true,
    then: Joi.string().trim().lowercase().email().required(),
    otherwise: Joi.string().optional().allow('', null),
  }),
});

export const resetPasswordSchema = Joi.object({
  hasDomain: Joi.boolean().default(false),
  email: Joi.string().trim().lowercase().email().required(),
  domainEmail: Joi.when('hasDomain', {
    is: true,
    then: Joi.string().trim().lowercase().email().required(),
    otherwise: Joi.string().optional().allow('', null),
  }),
  code: Joi.string().trim().length(6).pattern(/^\d{6}$/).required(),
  newPassword: strongPasswordSchema,
});

export function validateSchema<T>(schema: Joi.ObjectSchema<T>, data: unknown): T {
  const { error, value } = schema.validate(data, { abortEarly: false, stripUnknown: true });
  if (error) {
    const messages = error.details.map((d) => d.message);
    const err = new Error(messages[0]);
    (err as { statusCode?: number; details?: string[] }).statusCode = 400;
    (err as { statusCode?: number; details?: string[] }).details = messages;
    throw err;
  }
  return value;
}
