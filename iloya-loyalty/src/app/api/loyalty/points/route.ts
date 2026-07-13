import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { listPointTransactions } from '@/lib/loyalty/points';

export type ListPointsApiResponse = Awaited<ReturnType<typeof listPointTransactions>>;

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const page = Number(searchParams.get('page') || '1');
    const limit = Number(searchParams.get('limit') || '50');

    const data = await listPointTransactions(user.merchantId, { search, page, limit });
    return NextResponse.json({ data });
  } catch (error) {
    console.error('Error listing points:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to list points' } }, { status: 500 });
  }
}
