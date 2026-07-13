/** Shape of order data we expect from order webhooks */
export type LoyaltyOrderPayload = {
  id?: string | null;
  orderNumber?: string | null;
  status?: string | null;
  totalFinalPrice?: number | null;
  totalPrice?: number | null;
  customerId?: string | null;
  email?: string | null;
  customer?: {
    id?: string | null;
    email?: string | null;
    firstName?: string | null;
    lastName?: string | null;
  } | null;
  shippingAddress?: {
    firstName?: string | null;
    lastName?: string | null;
  } | null;
  billingAddress?: {
    firstName?: string | null;
    lastName?: string | null;
  } | null;
};

export type PointTransactionType = 'EARN' | 'MANUAL' | 'SPEND' | 'REFUND';

export type PointTransactionDTO = {
  id: string;
  merchantId: string;
  idempotencyKey: string;
  customerId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  orderId: string | null;
  orderNumber: string | null;
  points: number;
  orderAmount: number | null;
  type: string;
  note: string | null;
  createdAt: string;
};

export type LoyaltySettingsDTO = {
  id: string;
  merchantId: string;
  pointsPerCurrency: number;
  minOrderAmount: number;
  isEnabled: boolean;
};

export type CustomerBalanceDTO = {
  customerId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  totalPoints: number;
  transactionCount: number;
};

export type ManualAdjustInput = {
  points: number;
  customerId?: string | null;
  customerEmail?: string | null;
  customerName?: string | null;
  note?: string | null;
  /** MANUAL = add points, SPEND = deduct points */
  type: 'MANUAL' | 'SPEND';
};

/** Order statuses that claw back earned points */
export const CANCEL_POINT_STATUSES = new Set([
  'CANCELLED',
  'CANCELED',
  'REFUNDED',
]);
