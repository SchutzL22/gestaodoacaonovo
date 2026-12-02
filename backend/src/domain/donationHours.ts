import { UserRole } from './enums/index.js';

export interface DonationHoursParams {
  quantity: number;
  role: string;
  hasCampaign: boolean;
  hoursPerUnit?: number | null;
  hoursLimit?: number | null;
  manualHoursEarned?: number | null;
}

export interface DonationHoursResult {
  rawHours: number;
  limitHours: number | null;
  hoursEarned: number;
  usedCampaignRule: boolean;
}

function roundHours(value: number): number {
  return Number(Math.max(0, value).toFixed(2));
}

/**
 * Calcula as horas complementares de uma doação conforme a regra da campanha.
 * - Apenas o perfil ALUNO recebe horas complementares.
 * - Quando vinculada a uma campanha, multiplica a quantidade recebida pela
 *   equivalência (hoursPerUnit) e aplica o limite máximo por doação (hoursLimit).
 * - O histórico acumulado do aluno (totalHoursEarned) é apenas para consulta e
 *   nunca entra no cálculo.
 */
export function calculateDonationHours({
  quantity,
  role,
  hasCampaign,
  hoursPerUnit,
  hoursLimit,
  manualHoursEarned,
}: DonationHoursParams): DonationHoursResult {
  if (role !== UserRole.ALUNO) {
    return {
      rawHours: 0,
      limitHours: hoursLimit ?? null,
      hoursEarned: 0,
      usedCampaignRule: hasCampaign,
    };
  }

  if (hasCampaign && hoursPerUnit !== null && hoursPerUnit !== undefined) {
    const safeQuantity = Math.max(0, Number(quantity) || 0);
    const safeRate = Math.max(0, Number(hoursPerUnit) || 0);
    const rawHours = roundHours(safeQuantity * safeRate);
    const hasLimit = hoursLimit !== null && hoursLimit !== undefined && Number(hoursLimit) >= 0;
    const limitHours = hasLimit ? Number(hoursLimit) : null;
    const hoursEarned = limitHours !== null ? roundHours(Math.min(rawHours, limitHours)) : rawHours;

    return {
      rawHours,
      limitHours,
      hoursEarned,
      usedCampaignRule: true,
    };
  }

  const fallbackHours = roundHours(Number(manualHoursEarned) || 0);
  return {
    rawHours: fallbackHours,
    limitHours: null,
    hoursEarned: fallbackHours,
    usedCampaignRule: false,
  };
}
