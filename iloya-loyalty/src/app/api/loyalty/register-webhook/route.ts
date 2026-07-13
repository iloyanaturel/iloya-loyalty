import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { AuthTokenManager } from '@/models/auth-token/manager';
import { registerOrderWebhook } from '@/lib/loyalty/register-webhook';

export async function POST(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const authToken = await AuthTokenManager.get(user.authorizedAppId);
    if (!authToken) {
      return NextResponse.json({ error: { statusCode: 404, message: 'Auth token not found' } }, { status: 404 });
    }

    const ok = await registerOrderWebhook(authToken, request.headers.get('host'));
    if (!ok) {
      return NextResponse.json({ error: { statusCode: 500, message: 'Webhook registration failed' } }, { status: 500 });
    }

    return NextResponse.json({ data: { registered: true } });
  } catch (error) {
    console.error('Error registering webhook:', error);
    return NextResponse.json({ error: { statusCode: 500, message: 'Failed to register webhook' } }, { status: 500 });
  }
}
