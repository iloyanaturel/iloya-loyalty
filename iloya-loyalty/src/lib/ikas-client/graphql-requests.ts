import { gql } from 'graphql-request';

export const GET_MERCHANT = gql`
  query getMerchant {
    getMerchant {
      id
      email
      storeName
    }
  }
`;

export const GET_AUTHORIZED_APP = gql`
  query getAuthorizedApp {
    getAuthorizedApp {
      id
      salesChannelId
    }
  }
`;

export const SAVE_WEBHOOKS = gql`
  mutation saveWebhooks($input: WebhookInput!) {
    saveWebhooks(input: $input) {
      id
      endpoint
      scope
      createdAt
      deleted
    }
  }
`;

export const LIST_WEBHOOK = gql`
  query listWebhook {
    listWebhook {
      id
      endpoint
      scope
      createdAt
      deleted
    }
  }
`;
