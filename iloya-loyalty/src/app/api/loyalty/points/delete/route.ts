import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { deleteAllPointTransactions, deletePointTransaction, deletePointTransactions } from '@/lib/loyalty/points';
import { validateRequest } from '@/lib/validation';
import z from 'zod';

const deleteBodySchema = z.object({
  ids: z.array(z.string()).optional(),
  deleteAll: z.boolean().optional(),
});

export async function DELETE(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const validation = validateRequest(deleteBodySchema, body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { ids, deleteAll } = validation.data;

    if (deleteAll) {
      const deleted = await deleteAllPointTransactions(user.merchantId);
      return NextResponse.json({ data: { deleted } });
    }

    if (ids && ids.length > 0) {
      const deleted = await deletePointTransactions(user.merchantId, ids);
      return NextResponse.json({ data: { deleted } });
    }

    return NextResponse.json({ error: { statusCode: 400, message: 'ids or deleteAll required' } }, { status: 400 });
  } catch (error) {
    console.error('Error deleting points:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to delete points' } }, { status: 500 });
  }
}
