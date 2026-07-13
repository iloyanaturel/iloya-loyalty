import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getOrCreateLoyaltySettings } from './settings';
import {
  CANCEL_POINT_STATUSES,
  type CustomerBalanceDTO,
  type LoyaltyOrderPayload,
  type ManualAdjustInput,
  type PointTransactionDTO,
} from './types';

type PointRow = {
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
  createdAt: Date;
};

function toDTO(row: PointRow): PointTransactionDTO {
  return {
    id: row.id,
    merchantId: row.merchantId,
    idempotencyKey: row.idempotencyKey,
    customerId: row.customerId,
    customerEmail: row.customerEmail,
    customerName: row.customerName,
    orderId: row.orderId,
    orderNumber: row.orderNumber,
    points: row.points,
    orderAmount: row.orderAmount,
    type: row.type,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}

function resolveCustomerName(order: LoyaltyOrderPayload): string | null {
  const fromCustomer = [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(' ').trim();
  if (fromCustomer) return fromCustomer;

  const fromShipping = [order.shippingAddress?.firstName, order.shippingAddress?.lastName].filter(Boolean).join(' ').trim();
  if (fromShipping) return fromShipping;

  const fromBilling = [order.billingAddress?.firstName, order.billingAddress?.lastName].filter(Boolean).join(' ').trim();
  return fromBilling || null;
}

function resolveOrderAmount(order: LoyaltyOrderPayload): number {
  const amount = order.totalFinalPrice ?? order.totalPrice ?? 0;
  return typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002';
}

export function calculatePoints(orderAmount: number, pointsPerCurrency: number): number {
  if (orderAmount <= 0 || pointsPerCurrency <= 0) return 0;
  return Math.floor(orderAmount * pointsPerCurrency);
}

export function isCancelledOrderStatus(status?: string | null): boolean {
  if (!status) return false;
  return CANCEL_POINT_STATUSES.has(status.toUpperCase());
}

async function findByIdempotency(merchantId: string, idempotencyKey: string): Promise<PointTransactionDTO | null> {
  const row = await prisma.pointTransaction.findUnique({
    where: { merchantId_idempotencyKey: { merchantId, idempotencyKey } },
  });
  return row ? toDTO(row) : null;
}

/**
 * Award parapuan for an ikas order. Idempotent via earn:{orderId}.
 */
export async function awardPointsForOrder(merchantId: string, order: LoyaltyOrderPayload): Promise<PointTransactionDTO | null> {
  const settings = await getOrCreateLoyaltySettings(merchantId);
  if (!settings.isEnabled) return null;

  const orderId = order.id ?? null;
  if (!orderId) return null;

  // Don't earn on already-cancelled payloads
  if (isCancelledOrderStatus(order.status)) return null;

  const idempotencyKey = `earn:${orderId}`;
  const existing = await findByIdempotency(merchantId, idempotencyKey);
  if (existing) return existing;

  const orderAmount = resolveOrderAmount(order);
  if (orderAmount < settings.minOrderAmount) return null;

  const points = calculatePoints(orderAmount, settings.pointsPerCurrency);
  if (points <= 0) return null;

  const customerId = order.customerId ?? order.customer?.id ?? null;
  const customerEmail = order.customer?.email ?? order.email ?? null;
  const customerName = resolveCustomerName(order);

  try {
    const created = await prisma.pointTransaction.create({
      data: {
        merchantId,
        idempotencyKey,
        customerId,
        customerEmail,
        customerName,
        orderId,
        orderNumber: order.orderNumber ?? null,
        points,
        orderAmount,
        type: 'EARN',
        note: `Sipariş #${order.orderNumber ?? orderId} için kazanılan parapuan`,
      },
    });
    return toDTO(created);
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return findByIdempotency(merchantId, idempotencyKey);
    }
    throw error;
  }
}

/**
 * Claw back earned points when an order is cancelled/refunded.
 * Creates a REFUND ledger row with negative points. Idempotent via refund:{orderId}.
 */
export async function refundPointsForCancelledOrder(
  merchantId: string,
  order: LoyaltyOrderPayload,
): Promise<PointTransactionDTO | null> {
  if (!isCancelledOrderStatus(order.status)) return null;

  const orderId = order.id ?? null;
  if (!orderId) return null;

  const refundKey = `refund:${orderId}`;
  const existingRefund = await findByIdempotency(merchantId, refundKey);
  if (existingRefund) return existingRefund;

  const earn = await findByIdempotency(merchantId, `earn:${orderId}`);
  if (!earn || earn.points <= 0) return null;

  try {
    const created = await prisma.pointTransaction.create({
      data: {
        merchantId,
        idempotencyKey: refundKey,
        customerId: earn.customerId ?? order.customerId ?? order.customer?.id ?? null,
        customerEmail: earn.customerEmail ?? order.customer?.email ?? order.email ?? null,
        customerName: earn.customerName ?? resolveCustomerName(order),
        orderId,
        orderNumber: earn.orderNumber ?? order.orderNumber ?? null,
        points: -Math.abs(earn.points),
        orderAmount: earn.orderAmount,
        type: 'REFUND',
        note: `Sipariş #${earn.orderNumber ?? orderId} iptal/iade — parapuan düşüldü`,
      },
    });
    return toDTO(created);
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return findByIdempotency(merchantId, refundKey);
    }
    throw error;
  }
}

export type CustomerRef = {
  customerId?: string | null;
  customerEmail?: string | null;
};

export async function getCustomerBalance(merchantId: string, ref: CustomerRef): Promise<number> {
  const customerId = ref.customerId?.trim() || null;
  const customerEmail = ref.customerEmail?.trim() || null;

  if (!customerId && !customerEmail) return 0;

  const where =
    customerId && customerEmail
      ? { merchantId, OR: [{ customerId }, { customerEmail }] }
      : customerId
        ? { merchantId, customerId }
        : { merchantId, customerEmail: customerEmail! };

  const agg = await prisma.pointTransaction.aggregate({
    where,
    _sum: { points: true },
  });

  return agg._sum.points ?? 0;
}

/**
 * Manual add (MANUAL, positive) or spend (SPEND, negative).
 */
export async function adjustPoints(
  merchantId: string,
  input: ManualAdjustInput,
): Promise<{ transaction: PointTransactionDTO; balance: number }> {
  const absolute = Math.floor(Math.abs(input.points));
  if (!Number.isFinite(absolute) || absolute <= 0) {
    throw new Error('points must be a positive integer');
  }

  const customerId = input.customerId?.trim() || null;
  const customerEmail = input.customerEmail?.trim() || null;
  const customerName = input.customerName?.trim() || null;

  if (!customerId && !customerEmail) {
    throw new Error('customerId or customerEmail is required');
  }

  if (input.type === 'SPEND') {
    const balance = await getCustomerBalance(merchantId, { customerId, customerEmail });
    if (balance < absolute) {
      throw new Error(`Yetersiz bakiye. Mevcut: ${balance}, istenen: ${absolute}`);
    }
  }

  const signedPoints = input.type === 'SPEND' ? -absolute : absolute;
  const idempotencyKey = `${input.type.toLowerCase()}:${randomUUID()}`;
  const defaultNote =
    input.type === 'SPEND' ? `Manuel harcama: ${absolute} puan` : `Manuel ekleme: ${absolute} puan`;

  const created = await prisma.pointTransaction.create({
    data: {
      merchantId,
      idempotencyKey,
      customerId,
      customerEmail,
      customerName,
      points: signedPoints,
      type: input.type,
      note: input.note?.trim() || defaultNote,
    },
  });

  const balance = await getCustomerBalance(merchantId, { customerId, customerEmail });
  return { transaction: toDTO(created), balance };
}

export async function listPointTransactions(
  merchantId: string,
  options: { search?: string; page?: number; limit?: number } = {},
): Promise<{ items: PointTransactionDTO[]; total: number; page: number; limit: number }> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));
  const search = options.search?.trim();

  const where = {
    merchantId,
    ...(search
      ? {
          OR: [
            { customerEmail: { contains: search } },
            { customerName: { contains: search } },
            { customerId: { contains: search } },
            { orderNumber: { contains: search } },
            { orderId: { contains: search } },
            { type: { contains: search } },
            { note: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.pointTransaction.count({ where }),
    prisma.pointTransaction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return { items: rows.map(toDTO), total, page, limit };
}

export async function listAllPointTransactions(merchantId: string): Promise<PointTransactionDTO[]> {
  const rows = await prisma.pointTransaction.findMany({
    where: { merchantId },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toDTO);
}

export async function deletePointTransaction(merchantId: string, id: string): Promise<boolean> {
  const existing = await prisma.pointTransaction.findFirst({ where: { id, merchantId } });
  if (!existing) return false;
  await prisma.pointTransaction.delete({ where: { id } });
  return true;
}

export async function deletePointTransactions(merchantId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const result = await prisma.pointTransaction.deleteMany({
    where: { merchantId, id: { in: ids } },
  });
  return result.count;
}

export async function deleteAllPointTransactions(merchantId: string): Promise<number> {
  const result = await prisma.pointTransaction.deleteMany({ where: { merchantId } });
  return result.count;
}

export async function getCustomerBalances(merchantId: string): Promise<CustomerBalanceDTO[]> {
  const rows = await prisma.pointTransaction.groupBy({
    by: ['customerId', 'customerEmail', 'customerName'],
    where: { merchantId },
    _sum: { points: true },
    _count: { _all: true },
  });

  return rows
    .map((row) => ({
      customerId: row.customerId,
      customerEmail: row.customerEmail,
      customerName: row.customerName,
      totalPoints: row._sum.points ?? 0,
      transactionCount: row._count._all,
    }))
    .filter((row) => row.totalPoints !== 0 || row.transactionCount > 0)
    .sort((a, b) => b.totalPoints - a.totalPoints);
}

export function buildPointsCsv(rows: PointTransactionDTO[]): string {
  const header = [
    'ID',
    'Musteri ID',
    'Musteri E-posta',
    'Musteri Adi',
    'Siparis ID',
    'Siparis No',
    'Parapuan',
    'Siparis Tutari',
    'Tip',
    'Not',
    'Tarih',
  ];

  const escape = (value: string | number | null | undefined) => {
    const raw = value == null ? '' : String(value);
    if (/[",\n\r]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
    return raw;
  };

  const lines = [
    header.join(','),
    ...rows.map((row) =>
      [
        row.id,
        row.customerId,
        row.customerEmail,
        row.customerName,
        row.orderId,
        row.orderNumber,
        row.points,
        row.orderAmount,
        row.type,
        row.note,
        row.createdAt,
      ]
        .map(escape)
        .join(','),
    ),
  ];

  return `\uFEFF${lines.join('\n')}`;
}
