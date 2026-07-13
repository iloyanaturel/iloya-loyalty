import { config } from '@/globals/config';
import { getIkas } from '@/helpers/api-helpers';
import { AuthToken } from '@/models/auth-token';
import { WebhookScope } from '@ikas/admin-api-client';

/**
 * Registers order created + updated webhooks for earn and cancel clawback.
 */
export async function registerOrderWebhook(token: AuthToken, host?: string | null): Promise<boolean> {
  const deployUrl = resolveDeployUrl(host);
  const endpoint = `${deployUrl}/api/webhooks/ikas`;

  const ikasClient = getIkas(token);
  const result = await ikasClient.mutations.saveWebhooks({
    input: {
      endpoint,
      scopes: [WebhookScope.ORDER_CREATED, WebhookScope.ORDER_UPDATED],
    },
  });

  if (!result.isSuccess) {
    console.error('Failed to register order webhook', result.error || result.errors);
    return false;
  }

  return true;
}

function resolveDeployUrl(host?: string | null): string {
  const configured = process.env.NEXT_PUBLIC_DEPLOY_URL || config.oauth.redirectUri.replace('/api/oauth/callback/ikas', '');

  if (host && configured.includes('localhost') && !host.includes('localhost')) {
    return `https://${host}`;
  }

  return configured.replace(/\/$/, '');
}
