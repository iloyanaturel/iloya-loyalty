'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Download, Loader2, MinusCircle, PlusCircle, RefreshCw, Trash2, Webhook } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiRequests } from '@/lib/api-requests';
import type { CustomerBalanceDTO, LoyaltySettingsDTO, PointTransactionDTO } from '@/lib/loyalty/types';

function typeLabel(type: string) {
  switch (type) {
    case 'EARN':
      return 'Kazanım';
    case 'MANUAL':
      return 'Manuel';
    case 'SPEND':
      return 'Harcama';
    case 'REFUND':
      return 'İade/İptal';
    default:
      return type;
  }
}

interface HomePageProps {
  token: string | null;
  storeName?: string;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('tr-TR');
  } catch {
    return iso;
  }
}

const HomePage: React.FC<HomePageProps> = ({ token, storeName }) => {
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [points, setPoints] = useState<PointTransactionDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [balances, setBalances] = useState<CustomerBalanceDTO[]>([]);
  const [settings, setSettings] = useState<LoyaltySettingsDTO | null>(null);
  const [pointsPerCurrency, setPointsPerCurrency] = useState('1');
  const [minOrderAmount, setMinOrderAmount] = useState('0');
  const [isEnabled, setIsEnabled] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adjustType, setAdjustType] = useState<'MANUAL' | 'SPEND'>('MANUAL');
  const [adjustPoints, setAdjustPoints] = useState('');
  const [adjustCustomerId, setAdjustCustomerId] = useState('');
  const [adjustCustomerEmail, setAdjustCustomerEmail] = useState('');
  const [adjustCustomerName, setAdjustCustomerName] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

  const totalPointsSum = useMemo(() => points.reduce((sum, row) => sum + row.points, 0), [points]);

  const loadData = useCallback(
    async (currentToken: string, searchTerm?: string) => {
      setLoading(true);
      setError(null);
      try {
        const [pointsRes, settingsRes, balancesRes] = await Promise.all([
          ApiRequests.loyalty.listPoints(currentToken, { search: searchTerm || undefined, page: 1, limit: 100 }),
          ApiRequests.loyalty.getSettings(currentToken),
          ApiRequests.loyalty.getBalances(currentToken),
        ]);

        if (pointsRes.status === 200 && pointsRes.data?.data) {
          setPoints(pointsRes.data.data.items);
          setTotal(pointsRes.data.data.total);
        }

        if (settingsRes.status === 200 && settingsRes.data?.data?.settings) {
          const s = settingsRes.data.data.settings;
          setSettings(s);
          setPointsPerCurrency(String(s.pointsPerCurrency));
          setMinOrderAmount(String(s.minOrderAmount));
          setIsEnabled(s.isEnabled);
        }

        if (balancesRes.status === 200 && balancesRes.data?.data?.balances) {
          setBalances(balancesRes.data.data.balances);
        }
      } catch (err) {
        console.error(err);
        setError('Veriler yüklenirken bir hata oluştu.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (token) {
      void loadData(token);
    } else {
      setLoading(false);
    }
  }, [token, loadData]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === points.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(points.map((p) => p.id)));
    }
  };

  const handleSaveSettings = async () => {
    if (!token) return;
    setSavingSettings(true);
    setMessage(null);
    setError(null);
    try {
      const res = await ApiRequests.loyalty.updateSettings(token, {
        pointsPerCurrency: Number(pointsPerCurrency) || 0,
        minOrderAmount: Number(minOrderAmount) || 0,
        isEnabled,
      });
      if (res.status === 200 && res.data?.data?.settings) {
        setSettings(res.data.data.settings);
        setMessage('Ayarlar kaydedildi.');
      } else {
        setError('Ayarlar kaydedilemedi.');
      }
    } catch {
      setError('Ayarlar kaydedilemedi.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!token || selectedIds.size === 0) return;
    if (!window.confirm(`${selectedIds.size} parapuan kaydı silinecek. Emin misiniz?`)) return;

    setActionLoading(true);
    setMessage(null);
    setError(null);
    try {
      await ApiRequests.loyalty.deletePoints(token, { ids: Array.from(selectedIds) });
      setSelectedIds(new Set());
      setMessage('Seçili kayıtlar silindi.');
      await loadData(token, search);
    } catch {
      setError('Silme işlemi başarısız.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteOne = async (id: string) => {
    if (!token) return;
    if (!window.confirm('Bu parapuan kaydı silinecek. Emin misiniz?')) return;

    setActionLoading(true);
    setMessage(null);
    setError(null);
    try {
      await ApiRequests.loyalty.deletePoint(token, id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setMessage('Kayıt silindi.');
      await loadData(token, search);
    } catch {
      setError('Silme işlemi başarısız.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!token) return;
    if (!window.confirm('TÜM parapuan kayıtları silinecek. Bu işlem geri alınamaz. Emin misiniz?')) return;

    setActionLoading(true);
    setMessage(null);
    setError(null);
    try {
      await ApiRequests.loyalty.deletePoints(token, { deleteAll: true });
      setSelectedIds(new Set());
      setMessage('Tüm parapuanlar silindi.');
      await loadData(token, search);
    } catch {
      setError('Toplu silme başarısız.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (!token) return;
    setActionLoading(true);
    setError(null);
    try {
      const res = await axios.get(ApiRequests.loyalty.exportCsvUrl, {
        headers: { Authorization: `JWT ${token}` },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `parapuanlar-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setMessage('Excel (CSV) dosyası indirildi.');
    } catch {
      setError('Excel export başarısız.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRegisterWebhook = async () => {
    if (!token) return;
    setActionLoading(true);
    setMessage(null);
    setError(null);
    try {
      const res = await ApiRequests.loyalty.registerWebhook(token);
      if (res.status === 200) {
        setMessage('Webhook kaydı tamamlandı (sipariş oluşturma + güncelleme/iptal).');
      } else {
        setError('Webhook kaydı başarısız. Deploy URL ve izinleri kontrol edin.');
      }
    } catch {
      setError('Webhook kaydı başarısız.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAdjust = async () => {
    if (!token) return;
    const pointsValue = Number(adjustPoints);
    if (!Number.isFinite(pointsValue) || pointsValue <= 0) {
      setError('Geçerli bir puan miktarı girin.');
      return;
    }
    if (!adjustCustomerId.trim() && !adjustCustomerEmail.trim()) {
      setError('Müşteri ID veya e-posta gerekli.');
      return;
    }

    setActionLoading(true);
    setMessage(null);
    setError(null);
    try {
      const res = await ApiRequests.loyalty.adjustPoints(token, {
        type: adjustType,
        points: pointsValue,
        customerId: adjustCustomerId.trim() || null,
        customerEmail: adjustCustomerEmail.trim() || null,
        customerName: adjustCustomerName.trim() || null,
        note: adjustNote.trim() || null,
      });

      if (res.status === 200 && res.data?.data) {
        const verb = adjustType === 'SPEND' ? 'harcandı' : 'eklendi';
        setMessage(`${pointsValue} puan ${verb}. Güncel bakiye: ${res.data.data.balance}`);
        setAdjustPoints('');
        setAdjustNote('');
        await loadData(token, search);
      } else {
        const apiError = res.data?.error?.message || 'İşlem başarısız.';
        setError(apiError);
      }
    } catch (err: unknown) {
      const apiMessage =
        axios.isAxiosError(err) && err.response?.data?.error?.message
          ? String(err.response.data.error.message)
          : 'İşlem başarısız.';
      setError(apiMessage);
    } finally {
      setActionLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-[1200px] bg-background p-6 min-h-[100vh]">
        <div className="rounded-xl border border-dashed bg-muted p-20 text-center">
          <h3 className="mb-2 text-lg font-semibold">Kimlik doğrulama gerekli</h3>
          <p className="text-muted-foreground">Sadakat panelini kullanmak için giriş yapın.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 bg-background p-6 min-h-[100vh]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">İloya Sadakat / Parapuan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {storeName ? (
              <>
                Mağaza: <span className="font-medium text-foreground">{storeName}</span>
              </>
            ) : (
              'ikas siparişlerinden otomatik parapuan kazandırın ve yönetin.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => token && loadData(token, search)} disabled={loading || actionLoading}>
            <RefreshCw className={loading ? 'animate-spin' : ''} />
            Yenile
          </Button>
          <Button variant="outline" size="sm" onClick={handleRegisterWebhook} disabled={actionLoading}>
            <Webhook />
            Webhook kaydet
          </Button>
          <Button size="sm" onClick={handleExportExcel} disabled={actionLoading || total === 0}>
            <Download />
            Excel indir
          </Button>
        </div>
      </div>

      {(message || error) && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            error ? 'border-destructive/30 bg-destructive/5 text-destructive' : 'border-chart-5/30 bg-chart-5/10 text-foreground'
          }`}
        >
          {error || message}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Toplam kayıt</CardDescription>
            <CardTitle className="text-3xl">{total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Listelenen parapuan</CardDescription>
            <CardTitle className="text-3xl">{totalPointsSum}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Müşteri sayısı</CardDescription>
            <CardTitle className="text-3xl">{balances.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Kazanım ayarları</CardTitle>
          <CardDescription>
            Varsayılan: her 1 TL sipariş tutarı için 1 parapuan. Sipariş oluşunca kazanılır; iptal/iade olunca düşülür.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="pointsPerCurrency">1 TL başına puan</Label>
            <Input
              id="pointsPerCurrency"
              type="number"
              min="0"
              step="0.1"
              value={pointsPerCurrency}
              onInput={(e) => setPointsPerCurrency((e.target as HTMLInputElement).value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="minOrderAmount">Minimum sipariş tutarı</Label>
            <Input
              id="minOrderAmount"
              type="number"
              min="0"
              step="1"
              value={minOrderAmount}
              onInput={(e) => setMinOrderAmount((e.target as HTMLInputElement).value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="isEnabled">Program durumu</Label>
            <select
              id="isEnabled"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={isEnabled ? '1' : '0'}
              onChange={(e) => setIsEnabled(e.target.value === '1')}
            >
              <option value="1">Aktif</option>
              <option value="0">Pasif</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button onClick={handleSaveSettings} disabled={savingSettings} className="w-full">
              {savingSettings ? <Loader2 className="animate-spin" /> : null}
              Kaydet
            </Button>
          </div>
          {settings && (
            <p className="text-muted-foreground md:col-span-4 text-xs">
              Mevcut: {settings.pointsPerCurrency} puan / TL · min {settings.minOrderAmount} TL ·{' '}
              {settings.isEnabled ? 'aktif' : 'pasif'}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manuel puan ekle / harca</CardTitle>
          <CardDescription>
            Müşteriye manuel parapuan ekleyin veya bakiyeden düşürün. Harcamada yetersiz bakiyede işlem reddedilir.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="adjustType">İşlem tipi</Label>
            <select
              id="adjustType"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={adjustType}
              onChange={(e) => setAdjustType(e.target.value as 'MANUAL' | 'SPEND')}
            >
              <option value="MANUAL">Puan ekle</option>
              <option value="SPEND">Puan harca</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="adjustPoints">Puan</Label>
            <Input
              id="adjustPoints"
              type="number"
              min="1"
              step="1"
              value={adjustPoints}
              onInput={(e) => setAdjustPoints((e.target as HTMLInputElement).value)}
              placeholder="örn. 100"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="adjustCustomerName">Müşteri adı (opsiyonel)</Label>
            <Input
              id="adjustCustomerName"
              value={adjustCustomerName}
              onInput={(e) => setAdjustCustomerName((e.target as HTMLInputElement).value)}
              placeholder="Ad Soyad"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="adjustCustomerEmail">Müşteri e-posta</Label>
            <Input
              id="adjustCustomerEmail"
              type="email"
              value={adjustCustomerEmail}
              onInput={(e) => setAdjustCustomerEmail((e.target as HTMLInputElement).value)}
              placeholder="musteri@ornek.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="adjustCustomerId">Müşteri ID (opsiyonel)</Label>
            <Input
              id="adjustCustomerId"
              value={adjustCustomerId}
              onInput={(e) => setAdjustCustomerId((e.target as HTMLInputElement).value)}
              placeholder="ikas customer id"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="adjustNote">Not (opsiyonel)</Label>
            <Input
              id="adjustNote"
              value={adjustNote}
              onInput={(e) => setAdjustNote((e.target as HTMLInputElement).value)}
              placeholder="Kampanya, düzeltme..."
            />
          </div>
          <div className="md:col-span-3 flex flex-wrap gap-2">
            <Button onClick={handleAdjust} disabled={actionLoading}>
              {adjustType === 'SPEND' ? <MinusCircle /> : <PlusCircle />}
              {adjustType === 'SPEND' ? 'Puan harca' : 'Puan ekle'}
            </Button>
            <p className="text-muted-foreground self-center text-xs">
              E-posta veya müşteri ID’den en az biri zorunlu.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Parapuan kayıtları</CardTitle>
            <CardDescription>İstediğiniz kaydı silin veya Excel olarak indirin.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="E-posta, isim, sipariş no ara..."
              className="w-[240px]"
              value={search}
              onInput={(e) => setSearch((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && token) void loadData(token, search);
              }}
            />
            <Button variant="outline" onClick={() => token && loadData(token, search)} disabled={loading}>
              Ara
            </Button>
            <Button variant="destructive" onClick={handleDeleteSelected} disabled={actionLoading || selectedIds.size === 0}>
              <Trash2 />
              Seçilenleri sil
            </Button>
            <Button variant="outline" onClick={handleDeleteAll} disabled={actionLoading || total === 0}>
              Tümünü sil
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-muted-foreground flex items-center justify-center gap-2 py-16">
              <Loader2 className="animate-spin" />
              Yükleniyor...
            </div>
          ) : points.length === 0 ? (
            <div className="rounded-lg border border-dashed py-16 text-center">
              <p className="font-medium">Henüz parapuan kaydı yok</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Webhook kaydedildikten sonra yeni ikas siparişlerinde otomatik oluşur.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === points.length && points.length > 0}
                        onChange={toggleSelectAll}
                        aria-label="Tümünü seç"
                      />
                    </th>
                    <th className="px-3 py-2 font-medium">Tarih</th>
                    <th className="px-3 py-2 font-medium">Tip</th>
                    <th className="px-3 py-2 font-medium">Müşteri</th>
                    <th className="px-3 py-2 font-medium">Sipariş</th>
                    <th className="px-3 py-2 font-medium">Tutar</th>
                    <th className="px-3 py-2 font-medium">Parapuan</th>
                    <th className="px-3 py-2 font-medium">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(row.id)}
                          onChange={() => toggleSelect(row.id)}
                          aria-label="Kaydı seç"
                        />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatDate(row.createdAt)}</td>
                      <td className="px-3 py-2">
                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">{typeLabel(row.type)}</span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium">{row.customerName || '—'}</div>
                        <div className="text-muted-foreground text-xs">{row.customerEmail || row.customerId || '—'}</div>
                      </td>
                      <td className="px-3 py-2">{row.orderNumber || row.orderId || '—'}</td>
                      <td className="px-3 py-2">{row.orderAmount != null ? `${row.orderAmount.toFixed(2)} TL` : '—'}</td>
                      <td className={`px-3 py-2 font-semibold ${row.points < 0 ? 'text-destructive' : 'text-chart-5'}`}>
                        {row.points > 0 ? `+${row.points}` : row.points}
                      </td>
                      <td className="px-3 py-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeleteOne(row.id)}
                          disabled={actionLoading}
                        >
                          <Trash2 />
                          Sil
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {balances.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Müşteri bakiyeleri</CardTitle>
            <CardDescription>Müşteri bazında toplam parapuan özeti.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[500px] text-left text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="px-3 py-2 font-medium">Müşteri</th>
                    <th className="px-3 py-2 font-medium">E-posta</th>
                    <th className="px-3 py-2 font-medium">Kayıt</th>
                    <th className="px-3 py-2 font-medium">Toplam puan</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((row, index) => (
                    <tr key={`${row.customerId}-${row.customerEmail}-${index}`} className="border-b last:border-0">
                      <td className="px-3 py-2">{row.customerName || row.customerId || '—'}</td>
                      <td className="px-3 py-2">{row.customerEmail || '—'}</td>
                      <td className="px-3 py-2">{row.transactionCount}</td>
                      <td className="px-3 py-2 font-semibold">{row.totalPoints}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default HomePage;
