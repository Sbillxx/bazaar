'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'react-hot-toast';
import {
  CheckCircle2,
  Save,
  Trash2,
  Search,
  X,
  PlusCircle,
} from 'lucide-react';

interface AdminBookingRow {
  id: string;
  boothId: string;
  userId: string;
  status: string;
  price: number;
  dpAmount: number;
  paidAmount: number;
  refundAmount: number;
  paymentMethod?: string | null;
  products?: string | null;
  notes?: string | null;
  checkedInAt?: string | null;
  createdAt: string;
  booth: {
    id: string;
    name: string;
    category: string;
    status: string;
  };
  user: {
    id: string;
    username: string;
    name: string;
    standName?: string | null;
    phone?: string | null;
    origin?: string | null;
  };
}

interface TenantGroup {
  userId: string;
  standName: string;
  ownerName: string;
  username: string;
  phone?: string | null;
  checkedInAt?: string | null;
  items: AdminBookingRow[];
  totalSewa: number;
  totalDibayar: number;
  totalSisa: number;
}

interface AdminBookingsPanelProps {
  token: string;
  onChanged?: () => void;
}

export default function AdminBookingsPanel({ token, onChanged }: AdminBookingsPanelProps) {
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  // Admin Assign Stand state
  const [availableBooths, setAvailableBooths] = useState<any[]>([]);
  const [tenantUsers, setTenantUsers] = useState<any[]>([]);
  const [assignUserId, setAssignUserId] = useState('');
  const [assignBoothId, setAssignBoothId] = useState('');
  const [assignProducts, setAssignProducts] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [edits, setEdits] = useState<
    Record<
      string,
      {
        payInput: string;
        refundInput: string;
        paymentMethod: string;
      }
    >
  >({});

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const [res, boothsRes, usersRes] = await Promise.all([
        fetch('/api/bookings', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/booths'),
        fetch('/api/users', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (boothsRes.ok) {
        const bList = await boothsRes.json();
        setAvailableBooths(
          (Array.isArray(bList) ? bList : [])
            .filter((b: any) => b.status === 'available' && b.assetType !== 'table')
            .sort((a: any, b: any) =>
              String(a.name).localeCompare(String(b.name), undefined, {
                numeric: true,
                sensitivity: 'base',
              })
            )
        );
      }

      if (usersRes.ok) {
        const uList = await usersRes.json();
        setTenantUsers(
          (Array.isArray(uList) ? uList : [])
            .filter((u: any) => u.role !== 'ADMIN')
            .sort((a: any, b: any) =>
              String(a.standName || a.name).localeCompare(String(b.standName || b.name))
            )
        );
      }

      if (res.ok) {
        const data: AdminBookingRow[] = await res.json();
        setBookings(data);
        const initEdits: Record<
          string,
          { payInput: string; refundInput: string; paymentMethod: string }
        > = {};
        data.forEach((b) => {
          if (!initEdits[b.userId]) {
            const totalRefund = data
              .filter((x) => x.userId === b.userId)
              .reduce((s, x) => s + Number(x.refundAmount || 0), 0);
            initEdits[b.userId] = {
              payInput: '',
              refundInput: totalRefund > 0 ? String(totalRefund) : '',
              paymentMethod: b.paymentMethod || 'TF',
            };
          }
        });
        setEdits(initEdits);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const tenantGroups = useMemo<TenantGroup[]>(() => {
    const map = new Map<string, TenantGroup>();

    bookings.forEach((b) => {
      if (!map.has(b.userId)) {
        map.set(b.userId, {
          userId: b.userId,
          standName: b.user.standName || b.user.name,
          ownerName: b.user.name,
          username: b.user.username,
          phone: b.user.phone,
          checkedInAt: b.checkedInAt,
          items: [],
          totalSewa: 0,
          totalDibayar: 0,
          totalSisa: 0,
        });
      }
      const grp = map.get(b.userId)!;
      grp.items.push(b);
      if (b.status !== 'refund' && b.status !== 'cancelled') {
        const price = Number(b.price || 0);
        const paid = Number(b.paidAmount || 0);
        grp.totalSewa += price;
        grp.totalDibayar += paid;
        grp.totalSisa += Math.max(0, price - paid);
      }
    });

    return Array.from(map.values()).sort((a, b) => a.standName.localeCompare(b.standName));
  }, [bookings]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tenantGroups;
    return tenantGroups.filter(
      (g) =>
        g.standName.toLowerCase().includes(q) ||
        g.ownerName.toLowerCase().includes(q) ||
        g.username.toLowerCase().includes(q) ||
        g.items.some((i) => i.booth.name.toLowerCase().includes(q))
    );
  }, [tenantGroups, search]);

  const activeTenant = useMemo(
    () => tenantGroups.find((g) => g.userId === selectedUserId) || null,
    [tenantGroups, selectedUserId]
  );

  const handleAssignBooth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignUserId || !assignBoothId) {
      toast.error('Pilih Tenant dan Tenda kosong terlebih dahulu');
      return;
    }
    setAssigning(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: assignUserId,
          boothId: assignBoothId,
          products: assignProducts.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mendaftarkan tenda');
      toast.success('Tenda berhasil di-assign ke tenant!');
      setSelectedUserId(assignUserId);
      setAssignBoothId('');
      setAssignProducts('');
      fetchBookings();
      onChanged?.();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleSaveTenantInvoice = async (grp: TenantGroup) => {
    const e = edits[grp.userId] || {
      payInput: '',
      refundInput: '',
      paymentMethod: 'TF',
    };

    const addPay = parseFloat(e.payInput) || 0;
    const refund = parseFloat(e.refundInput) || 0;

    if (refund === 0 && grp.totalSewa > 0 && addPay > grp.totalSisa) {
      toast.error(
        `Nominal melebihi sisa tagihan! Maksimal pembayaran: Rp ${grp.totalSisa.toLocaleString('id-ID')}`
      );
      return;
    }

    const activeItems = grp.items
      .filter((i) => i.status !== 'refund' && i.status !== 'cancelled')
      .sort((a, b) => a.booth.name.localeCompare(b.booth.name));

    if (activeItems.length === 0) {
      toast.error('Tidak ada stand aktif untuk tenant ini');
      return;
    }

    try {
      if (refund > 0) {
        for (let idx = 0; idx < activeItems.length; idx++) {
          const item = activeItems[idx];
          const res = await fetch(`/api/bookings/${item.id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              status: 'refund',
              dpAmount: Number(item.dpAmount || 0),
              paidAmount: Number(item.paidAmount || 0),
              refundAmount: idx === 0 ? refund : 0,
              paymentMethod: e.paymentMethod,
              notes: item.notes || '',
            }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Gagal memperbarui status refund');
          }
        }
      } else {
        const newTotalPaid = grp.totalDibayar + addPay;
        let allocatedSum = 0;

        for (let idx = 0; idx < activeItems.length; idx++) {
          const item = activeItems[idx];
          const currentPaid = Number(item.paidAmount || 0);
          let nextPaid = currentPaid;

          if (addPay > 0 || (newTotalPaid > 0 && currentPaid === 0)) {
            if (newTotalPaid >= grp.totalSewa && grp.totalSewa > 0) {
              nextPaid = item.price;
            } else if (idx === activeItems.length - 1) {
              nextPaid = Math.min(item.price, Math.max(0, newTotalPaid - allocatedSum));
            } else {
              nextPaid =
                grp.totalSewa > 0
                  ? Math.min(item.price, Math.round((item.price / grp.totalSewa) * newTotalPaid))
                  : 0;
            }
            allocatedSum += nextPaid;
          }

          const shouldUpdateMethodOnly = addPay === 0 && item.paymentMethod !== e.paymentMethod;
          if (nextPaid === currentPaid && !shouldUpdateMethodOnly) continue;

          const currentDp = Number(item.dpAmount || 0);
          const nextDp = currentDp === 0 || nextPaid < currentDp ? nextPaid : currentDp;

          let nextStatus = item.status;
          if (nextPaid >= item.price && item.price > 0) {
            nextStatus = 'lunas';
          } else if (nextPaid > 0) {
            nextStatus = 'dp';
          } else {
            nextStatus = 'pending';
          }

          const res = await fetch(`/api/bookings/${item.id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              status: nextStatus,
              dpAmount: nextDp,
              paidAmount: nextPaid,
              refundAmount: Number(item.refundAmount || 0),
              paymentMethod: e.paymentMethod,
              notes: item.notes || '',
            }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Gagal memperbarui pembayaran invoice');
          }
        }
      }

      toast.success(`Invoice ${grp.standName} berhasil diperbarui!`);
      fetchBookings();
      onChanged?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteBooking = async (row: AdminBookingRow) => {
    if (
      !window.confirm(
        `Lepas & batalkan tenda ${row.booth.name} milik ${row.user.standName || row.user.name}?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/bookings/${row.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Gagal membatalkan booking');
      toast.success(`${row.booth.name} dilepas kembali ke status Tersedia`);
      fetchBookings();
      onChanged?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const getStandPillClass = (status: string) => {
    switch (status) {
      case 'lunas':
      case 'confirmed':
        return 'fresh-pill-ok';
      case 'dp':
        return 'fresh-pill-dp';
      case 'refund':
      case 'cancelled':
        return 'fresh-pill-wait';
      default:
        return 'fresh-pill-pend';
    }
  };

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">
          Komitmen &amp; Bayar
        </h1>
        <p className="text-xs sm:text-sm text-[#66746E] mt-0.5">
          Daftarkan tenda kosong ke tenant, lalu kelola DP, pelunasan, atau refund dalam satu invoice gabungan.
        </p>
      </div>

      {/* Assign Stand Bar */}
      <form
        onSubmit={handleAssignBooth}
        className="fresh-card p-4.5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1.2fr_1.2fr_1fr_auto] gap-3 items-end"
      >
        <div>
          <label className="block font-bold text-xs text-[#2A3B35] mb-1.5 flex items-center gap-1.5">
            <PlusCircle className="h-3.5 w-3.5 text-[#10B981]" />
            Pilih Akun Tenant
          </label>
          <select
            value={assignUserId}
            onChange={(e) => setAssignUserId(e.target.value)}
            className="fresh-field cursor-pointer"
          >
            <option value="">-- Pilih Akun Tenant --</option>
            {tenantUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.standName || u.name} ({u.name} • @{u.username})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
            Tenda Kosong ({availableBooths.length})
          </label>
          <select
            value={assignBoothId}
            onChange={(e) => setAssignBoothId(e.target.value)}
            className="fresh-field cursor-pointer"
          >
            <option value="">-- Pilih Tenda Kosong --</option>
            {availableBooths.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {b.category} · Rp {Number(b.price || 0).toLocaleString('id-ID')}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
            Produk Jualan (Opsional)
          </label>
          <input
            type="text"
            placeholder="Kopi, snack..."
            value={assignProducts}
            onChange={(e) => setAssignProducts(e.target.value)}
            className="fresh-field"
          />
        </div>

        <button
          type="submit"
          disabled={assigning}
          className="min-h-[46px] px-5 rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] text-sm font-bold cursor-pointer disabled:opacity-50 shrink-0"
        >
          {assigning ? 'Memproses...' : '+ Assign Tenda'}
        </button>
      </form>

      {/* Tenant Search + Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <h3 className="text-base font-extrabold text-[#0E1F1A]">
          Tenant ({tenantGroups.length} Akun &middot; {bookings.length} Stand)
        </h3>
        <div className="relative w-full sm:w-80">
          <Search className="h-4 w-4 text-[#66746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama tenant / kode stand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="fresh-field pl-10 bg-white"
          />
        </div>
      </div>

      {/* Tenant Cards Grid matching BazaarSpace Admin.html */}
      {loading ? (
        <div className="fresh-card p-10 text-center text-sm text-[#66746E]">
          Memuat daftar tenant...
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl border-[1.5px] border-dashed border-[#CFD6D1] p-10 text-center text-sm text-[#66746E]">
          {search
            ? 'Tidak ada tenant yang cocok dengan pencarian.'
            : 'Belum ada stand terdaftar. Gunakan form Assign Tenda di atas.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredGroups.map((grp) => {
            const isSelected = grp.userId === selectedUserId;
            const isAllPaid = grp.totalSewa > 0 && grp.totalSisa === 0;

            return (
              <button
                key={grp.userId}
                type="button"
                onClick={() => setSelectedUserId(isSelected ? null : grp.userId)}
                className={`fresh-card p-4 text-left grid gap-2.5 transition-all cursor-pointer border-[1.5px]! ${
                  isSelected
                    ? 'border-[#10B981]! bg-[#F3FBF7]!'
                    : 'border-transparent! hover:border-[#CFD6D1]!'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <b className="block text-sm font-extrabold text-[#0E1F1A] truncate">
                      {grp.standName}
                    </b>
                    <div className="text-xs text-[#66746E] truncate">
                      {grp.ownerName} &middot; @{grp.username}
                    </div>
                  </div>
                  {grp.checkedInAt && (
                    <span className="fresh-pill fresh-pill-ok shrink-0">
                      <CheckCircle2 className="h-3 w-3" />
                      Hadir
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {grp.items.map((item) => (
                    <span
                      key={item.id}
                      className={`fresh-pill ${getStandPillClass(item.status)}`}
                    >
                      {item.booth.name} &bull;{' '}
                      {item.status === 'lunas' || item.status === 'confirmed'
                        ? 'Lunas'
                        : item.status === 'dp'
                          ? 'DP'
                          : item.status === 'refund'
                            ? 'Refund'
                            : 'Belum Bayar'}
                    </span>
                  ))}
                </div>

                <div className="text-xs text-[#0E1F1A] pt-1 border-t border-[#E3E8E4]/70">
                  Dibayar:{' '}
                  <b className="tabular-nums">
                    Rp {grp.totalDibayar.toLocaleString('id-ID')}
                  </b>{' '}
                  &middot;{' '}
                  {isAllPaid ? (
                    <b className="text-[#0A6B49]">Lunas Semua ✓</b>
                  ) : (
                    <>
                      Sisa:{' '}
                      <b className="text-[#A63A1B] tabular-nums">
                        Rp {grp.totalSisa.toLocaleString('id-ID')}
                      </b>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Tenant Unified Invoice Card */}
      {activeTenant &&
        (() => {
          const e = edits[activeTenant.userId] || {
            payInput: '',
            refundInput: '',
            paymentMethod: activeTenant.items[0]?.paymentMethod || 'TF',
          };
          const isAlreadyPaidOff = activeTenant.totalSewa > 0 && activeTenant.totalSisa === 0;
          const addPay = parseFloat(e.payInput) || 0;
          const refundVal = parseFloat(e.refundInput) || 0;
          const previewPaid =
            refundVal > 0 ? activeTenant.totalDibayar : activeTenant.totalDibayar + addPay;
          const isOverpaid =
            refundVal === 0 && activeTenant.totalSewa > 0 && addPay > activeTenant.totalSisa;
          const remaining = Math.max(0, activeTenant.totalSewa - previewPaid);
          const totalDpAwal = activeTenant.items.reduce(
            (s, i) => s + (i.dpAmount > 0 && i.dpAmount < i.price ? Number(i.dpAmount) : 0),
            0
          );
          const productList = Array.from(
            new Set(activeTenant.items.map((i) => i.products).filter(Boolean))
          ).join(' • ');

          return (
            <div className="fresh-card p-5 grid gap-4 border-[1.5px]! border-[#10B981]!">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-[#0E1F1A]">
                    Invoice Pembayaran Tenant
                  </h3>
                  <p className="text-xs text-[#66746E] mt-0.5">
                    {activeTenant.standName} &middot; {activeTenant.ownerName} &middot; @
                    {activeTenant.username}
                    {activeTenant.phone ? ` • ${activeTenant.phone}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  aria-label="Tutup"
                  className="min-h-[40px] px-3 rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] hover:bg-[#F4F6F3] text-[#0E1F1A] cursor-pointer grid place-items-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="grid gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {activeTenant.items.map((item) => (
                      <span
                        key={item.id}
                        className="fresh-pill fresh-pill-lock pr-1.5"
                      >
                        <span>
                          {item.booth.name} &middot; {item.booth.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteBooking(item)}
                          title={`Lepas ${item.booth.name}`}
                          className="p-1 rounded-full hover:bg-[#FFEDE7] hover:text-[#A63A1B] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-[#66746E]">Produk: {productList || '-'}</p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                    <small className="block text-[11px] font-semibold text-[#66746E]">
                      Harga Sewa
                    </small>
                    <b className="text-sm font-extrabold text-[#0E1F1A] tabular-nums">
                      Rp {activeTenant.totalSewa.toLocaleString('id-ID')}
                    </b>
                  </div>
                  <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                    <small className="block text-[11px] font-semibold text-[#66746E]">
                      Total Dibayarkan
                    </small>
                    <b className="text-sm font-extrabold text-[#0A6B49] tabular-nums">
                      Rp {previewPaid.toLocaleString('id-ID')}
                    </b>
                    {totalDpAwal > 0 && (
                      <span className="block text-[10px] text-[#66746E]">
                        DP awal Rp {totalDpAwal.toLocaleString('id-ID')}
                      </span>
                    )}
                  </div>
                  <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                    <small className="block text-[11px] font-semibold text-[#66746E]">
                      Sisa Tagihan
                    </small>
                    <b className="text-sm font-extrabold text-[#A63A1B] tabular-nums">
                      Rp {remaining.toLocaleString('id-ID')}
                    </b>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
                <div>
                  <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                    Nominal DP / Bayar (+)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={activeTenant.totalSisa}
                    disabled={isAlreadyPaidOff}
                    placeholder={isAlreadyPaidOff ? 'Sudah Lunas' : '0'}
                    value={isAlreadyPaidOff ? '' : e.payInput}
                    onChange={(ev) =>
                      setEdits((prev) => ({
                        ...prev,
                        [activeTenant.userId]: { ...e, payInput: ev.target.value },
                      }))
                    }
                    className={`fresh-field ${
                      isOverpaid ? 'border-[#9B1C1C]! bg-[#FDE8E8]!' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">Metode</label>
                  <select
                    value={e.paymentMethod}
                    onChange={(ev) =>
                      setEdits((prev) => ({
                        ...prev,
                        [activeTenant.userId]: { ...e, paymentMethod: ev.target.value },
                      }))
                    }
                    className="fresh-field cursor-pointer"
                  >
                    <option value="TF">Transfer (TF)</option>
                    <option value="Cash">Cash Teller</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                    Refund (Jika Ada)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={e.refundInput}
                    onChange={(ev) =>
                      setEdits((prev) => ({
                        ...prev,
                        [activeTenant.userId]: { ...e, refundInput: ev.target.value },
                      }))
                    }
                    className="fresh-field"
                  />
                </div>

                <button
                  type="button"
                  disabled={isOverpaid}
                  onClick={() => handleSaveTenantInvoice(activeTenant)}
                  className="min-h-[46px] px-5 rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Save className="h-4 w-4" />
                  Simpan
                </button>
              </div>

              {isOverpaid && (
                <div className="rounded-xl bg-[#FDE8E8] text-[#9B1C1C] px-3.5 py-2.5 text-xs font-bold">
                  Nominal melebihi sisa tagihan. Maksimal yang dapat dibayarkan: Rp{' '}
                  {activeTenant.totalSisa.toLocaleString('id-ID')}
                </div>
              )}

              <p className="text-xs text-[#66746E]">
                Status otomatis. DP dibagi proporsional ke semua tenda aktif di invoice ini.
              </p>
            </div>
          );
        })()}
    </div>
  );
}
