import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { adjustPoints } from '@/lib/loyalty/points';
import type { PointTransactionDTO } from '@/lib/loyalty/types';
import { validateRequest } from '@/lib/validation';
import z from 'zod';

export type AdjustPointsApiResponse = {
  transaction: PointTransactionDTO;
  balance: number;
};

const adjustSchema = z.object({
  type: z.enum(['MANUAL', 'SPEND']),
  points: z.number().positive(),
  customerId: z.string().optional().nullable(),
  customerEmail: z.string().optional().nullable(),
  customerName: z.string().optional().nullable(),
  note: z.string().optional().nullable(),
});

/**
 * POST /api/loyalty/adjust
 * MANUAL → add points, SPEND → deduct points (balance check).
 */
export async function POST(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = validateRequest(adjustSchema, body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const data = validation.data;
    const customerEmail = data.customerEmail?.trim() || null;
    const customerId = data.customerId?.trim() || null;

    if (!customerId && !customerEmail) {
      return NextResponse.json(
        { error: { statusCode: 400, message: 'customerId veya customerEmail gerekli' } },
        { status: 400 },
      );
    }

    try {
      const result = await adjustPoints(user.merchantId, {
        type: data.type,
        points: data.points,
        customerId,
        customerEmail,
        customerName: data.customerName?.trim() || null,
        note: data.note?.trim() || null,
      });

      return NextResponse.json({ data: result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Adjust failed';
      return NextResponse.json({ error: { statusCode: 400, message } }, { status: 400 });
    }
  } catch (error) {
    console.error('Error adjusting points:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to adjust points' } }, { status: 500 });
  }
}
