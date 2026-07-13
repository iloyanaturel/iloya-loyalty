import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { getOrCreateLoyaltySettings, updateLoyaltySettings } from '@/lib/loyalty/settings';
import type { LoyaltySettingsDTO } from '@/lib/loyalty/types';
import { validateRequest } from '@/lib/validation';
import z from 'zod';

export type LoyaltySettingsApiResponse = {
  settings: LoyaltySettingsDTO;
};

const updateSchema = z.object({
  pointsPerCurrency: z.number().min(0).optional(),
  minOrderAmount: z.number().min(0).optional(),
  isEnabled: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const settings = await getOrCreateLoyaltySettings(user.merchantId);
    return NextResponse.json({ data: { settings } });
  } catch (error) {
    console.error('Error fetching loyalty settings:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to fetch settings' } }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = validateRequest(updateSchema, body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const settings = await updateLoyaltySettings(user.merchantId, validation.data);
    return NextResponse.json({ data: { settings } });
  } catch (error) {
    console.error('Error updating loyalty settings:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to update settings' } }, { status: 500 });
  }
}
