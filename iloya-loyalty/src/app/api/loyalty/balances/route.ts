import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { getCustomerBalances } from '@/lib/loyalty/points';
import type { CustomerBalanceDTO } from '@/lib/loyalty/types';

export type BalancesApiResponse = {
  balances: CustomerBalanceDTO[];
};

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const balances = await getCustomerBalances(user.merchantId);
    return NextResponse.json({ data: { balances } });
  } catch (error) {
    console.error('Error fetching balances:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to fetch balances' } }, { status: 500 });
  }
}
