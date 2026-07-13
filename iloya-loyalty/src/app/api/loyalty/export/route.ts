import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { buildPointsCsv, listAllPointTransactions } from '@/lib/loyalty/points';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rows = await listAllPointTransactions(user.merchantId);
    const csv = buildPointsCsv(rows);
    const date = new Date().toISOString().slice(0, 10);
    const filename = `parapuanlar-${date}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error exporting points:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to export points' } }, { status: 500 });
  }
}
