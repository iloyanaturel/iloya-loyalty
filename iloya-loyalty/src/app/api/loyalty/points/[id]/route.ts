import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { deletePointTransaction } from '@/lib/loyalty/points';

type Params = { params: Promise<{ id: string }> };

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const deleted = await deletePointTransaction(user.merchantId, id);
    if (!deleted) {
      return NextResponse.json({ error: { statusCode: 404, message: 'Point transaction not found' } }, { status: 404 });
    }

    return NextResponse.json({ data: { deleted: true } });
  } catch (error) {
    console.error('Error deleting point transaction:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to delete point' } }, { status: 500 });
  }
}
