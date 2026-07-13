import axios from 'axios';
import { GetMerchantApiResponse } from '../app/api/ikas/get-merchant/route';
import { ListPointsApiResponse } from '../app/api/loyalty/points/route';
import { LoyaltySettingsApiResponse } from '../app/api/loyalty/settings/route';
import { BalancesApiResponse } from '../app/api/loyalty/balances/route';
import { AdjustPointsApiResponse } from '../app/api/loyalty/adjust/route';
import { ApiResponseType } from '../globals/constants';

export async function makePostRequest<T>({ url, data, token }: { url: string; data?: any; token?: string }) {
  return axios.post<ApiResponseType<T>>(url, data, {
    headers: token
      ? {
          Authorization: `JWT ${token}`,
        }
      : undefined,
  });
}

export async function makeGetRequest<T>({ url, data, token }: { url: string; data?: any; token?: string }) {
  return axios.get<ApiResponseType<T>>(url, {
    params: data,
    headers: token
      ? {
          Authorization: `JWT ${token}`,
        }
      : undefined,
    responseType: undefined,
  });
}

export async function makePutRequest<T>({ url, data, token }: { url: string; data?: any; token?: string }) {
  return axios.put<ApiResponseType<T>>(url, data, {
    headers: token
      ? {
          Authorization: `JWT ${token}`,
        }
      : undefined,
  });
}

export async function makeDeleteRequest<T>({ url, data, token }: { url: string; data?: any; token?: string }) {
  return axios.delete<ApiResponseType<T>>(url, {
    data,
    headers: token
      ? {
          Authorization: `JWT ${token}`,
        }
      : undefined,
  });
}

// API requests object - frontend-backend bridge
export const ApiRequests = {
  ikas: {
    getMerchant: (token: string) => makeGetRequest<GetMerchantApiResponse>({ url: '/api/ikas/get-merchant', token }),
  },
  loyalty: {
    listPoints: (token: string, params?: { search?: string; page?: number; limit?: number }) =>
      makeGetRequest<ListPointsApiResponse>({ url: '/api/loyalty/points', token, data: params }),
    deletePoint: (token: string, id: string) => makeDeleteRequest<{ deleted: boolean }>({ url: `/api/loyalty/points/${id}`, token }),
    deletePoints: (token: string, body: { ids?: string[]; deleteAll?: boolean }) =>
      makeDeleteRequest<{ deleted: number }>({ url: '/api/loyalty/points/delete', token, data: body }),
    getSettings: (token: string) => makeGetRequest<LoyaltySettingsApiResponse>({ url: '/api/loyalty/settings', token }),
    updateSettings: (
      token: string,
      data: { pointsPerCurrency?: number; minOrderAmount?: number; isEnabled?: boolean },
    ) => makePutRequest<LoyaltySettingsApiResponse>({ url: '/api/loyalty/settings', token, data }),
    getBalances: (token: string) => makeGetRequest<BalancesApiResponse>({ url: '/api/loyalty/balances', token }),
    registerWebhook: (token: string) => makePostRequest<{ registered: boolean }>({ url: '/api/loyalty/register-webhook', token }),
    adjustPoints: (
      token: string,
      data: {
        type: 'MANUAL' | 'SPEND';
        points: number;
        customerId?: string | null;
        customerEmail?: string | null;
        customerName?: string | null;
        note?: string | null;
      },
    ) => makePostRequest<AdjustPointsApiResponse>({ url: '/api/loyalty/adjust', token, data }),
    exportCsvUrl: '/api/loyalty/export',
  },
};
