import { NextRequest, NextResponse } from 'next/server';
import {
  validateIkasWebhookSignature,
  getParsedIkasWebhookData,
  type IkasWebhook,
  WebhookScope,
} from '@ikas/admin-api-client';
import { config } from '@/globals/config';
import { awardPointsForOrder, refundPointsForCancelledOrder } from '@/lib/loyalty/points';
import type { LoyaltyOrderPayload } from '@/lib/loyalty/types';

/**
 * Receives ikas webhooks.
 * - store/order/created → award parapuan
 * - store/order/updated → claw back on CANCELLED / REFUNDED
 */
export async function POST(request: NextRequest) {
  try {
    const clientSecret = config.oauth.clientSecret;
    if (!clientSecret) {
      return NextResponse.json({ error: 'CLIENT_SECRET not configured' }, { status: 500 });
    }

    const rawBody = await request.text();
    const webhookData = JSON.parse(rawBody) as IkasWebhook;

    if (!validateIkasWebhookSignature(webhookData, clientSecret)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const scope = webhookData.scope;
    const order = getParsedIkasWebhookData(webhookData, clientSecret) as LoyaltyOrderPayload;

    if (scope === WebhookScope.ORDER_CREATED || scope === 'store/order/created') {
      await awardPointsForOrder(webhookData.merchantId, order);
    }

    if (scope === WebhookScope.ORDER_UPDATED || scope === 'store/order/updated') {
      await refundPointsForCancelledOrder(webhookData.merchantId, order);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
