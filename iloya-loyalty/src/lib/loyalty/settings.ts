import { prisma } from '@/lib/prisma';
import type { LoyaltySettingsDTO } from './types';

function toDTO(row: {
  id: string;
  merchantId: string;
  pointsPerCurrency: number;
  minOrderAmount: number;
  isEnabled: boolean;
}): LoyaltySettingsDTO {
  return {
    id: row.id,
    merchantId: row.merchantId,
    pointsPerCurrency: row.pointsPerCurrency,
    minOrderAmount: row.minOrderAmount,
    isEnabled: row.isEnabled,
  };
}

export async function getOrCreateLoyaltySettings(merchantId: string): Promise<LoyaltySettingsDTO> {
  const existing = await prisma.loyaltySettings.findUnique({ where: { merchantId } });
  if (existing) return toDTO(existing);

  const created = await prisma.loyaltySettings.create({
    data: { merchantId },
  });
  return toDTO(created);
}

export async function updateLoyaltySettings(
  merchantId: string,
  input: Partial<Pick<LoyaltySettingsDTO, 'pointsPerCurrency' | 'minOrderAmount' | 'isEnabled'>>,
): Promise<LoyaltySettingsDTO> {
  await getOrCreateLoyaltySettings(merchantId);

  const updated = await prisma.loyaltySettings.update({
    where: { merchantId },
    data: {
      ...(input.pointsPerCurrency !== undefined ? { pointsPerCurrency: input.pointsPerCurrency } : {}),
      ...(input.minOrderAmount !== undefined ? { minOrderAmount: input.minOrderAmount } : {}),
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
    },
  });

  return toDTO(updated);
}
