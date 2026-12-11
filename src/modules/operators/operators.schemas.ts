import Joi from 'joi';
import { strongPasswordSchema } from '../auth/auth.schemas';

export const createOperatorSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    'string.min': 'O nome do operador deve ter pelo menos 2 caracteres.',
    'any.required': 'O nome do operador é obrigatório.',
  }),
  email: Joi.string().trim().lowercase().email().required().messages({
    'string.email': 'Informe um e-mail pessoal válido para o operador.',
    'any.required': 'O e-mail pessoal do operador é obrigatório.',
  }),
  jobTitle: Joi.string().trim().min(2).max(80).required().messages({
    'any.required': 'O cargo do operador é obrigatório.',
  }),
  password: strongPasswordSchema,
});

export const updateDeskSchema = Joi.object({
  desk: Joi.string().trim().min(1).max(40).required().messages({
    'any.required': 'Informe o nome ou número do guichê.',
  }),
});

export const toggleOperatorStatusSchema = Joi.object({
  isActive: Joi.boolean().required(),
});
