export function normalizeDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidCNPJ(rawCnpj: string): boolean {
  const cnpj = normalizeDigits(rawCnpj);

  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  const calcDigit = (base: string, weights: number[]): number => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += Number(base[i]) * weights[i];
    }
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  const digit1 = calcDigit(cnpj.slice(0, 12), weights1);
  if (digit1 !== Number(cnpj[12])) return false;

  const digit2 = calcDigit(cnpj.slice(0, 13), weights2);
  return digit2 === Number(cnpj[13]);
}

export function formatCNPJ(rawCnpj: string): string {
  const cnpj = normalizeDigits(rawCnpj);
  if (cnpj.length !== 14) return rawCnpj;
  return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}
