'use client';

import React, { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from 'react-hot-toast';
import { FileSpreadsheet, FileText, Send } from 'lucide-react';
import { addDaysToDateStr, formatDateIndo } from '@/lib/event-days';

interface AdminReportsPanelProps {
  token: string;
}

export default function AdminReportsPanel({ token }: AdminReportsPanelProps) {
  const [eventName, setEventName] = useState('Qini Nasional ke-164');
  const [startDateInput, setStartDateInput] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [bookings, setBookings] = useState<any[]>([]);
  const [omsets, setOmsets] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [evRes, bkRes, omRes, usRes] = await Promise.all([
        fetch('/api/events'),
        fetch('/api/bookings', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/omset', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (evRes.ok) {
        const evData = await evRes.json();
        if (evData.activeEvent?.name) setEventName(evData.activeEvent.name);
        setStartDateInput(evData.activeEvent?.startDate || '');
      }
      if (bkRes.ok) setBookings(await bkRes.json());
      if (omRes.ok) {
        const omData = await omRes.json();
        setOmsets(omData.omsets || []);
      }
      if (usRes.ok) setUsers(await usRes.json());
    } catch (err) {
      console.error(err);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const totalMasukTF = bookings
    .filter((b) => (b.paymentMethod || 'TF') === 'TF' && b.status !== 'refund')
    .reduce((s, b) => s + Number(b.paidAmount || 0), 0);

  const totalMasukCash = bookings
    .filter((b) => b.paymentMethod === 'Cash' && b.status !== 'refund')
    .reduce((s, b) => s + Number(b.paidAmount || 0), 0);

  const totalRefund = bookings.reduce((s, b) => s + Number(b.refundAmount || 0), 0);
  const totalMasukBersih = totalMasukTF + totalMasukCash - totalRefund;

  const omsetByUserMap = new Map<
    string,
    {
      userId: string;
      name: string;
      standName: string;
      origin: string;
      d1: number;
      d2: number;
      d3: number;
      d4: number;
      total: number;
    }
  >();

  omsets.forEach((o) => {
    const key = o.userId;
    if (!omsetByUserMap.has(key)) {
      omsetByUserMap.set(key, {
        userId: key,
        name: o.name,
        standName: o.standName || o.name,
        origin: o.origin || '-',
        d1: 0,
        d2: 0,
        d3: 0,
        d4: 0,
        total: 0,
      });
    }
    const item = omsetByUserMap.get(key)!;
    const amt = Number(o.amount || 0);
    if (o.dayIndex === 1) item.d1 = amt;
    if (o.dayIndex === 2) item.d2 = amt;
    if (o.dayIndex === 3) item.d3 = amt;
    if (o.dayIndex === 4) item.d4 = amt;
    item.total = item.d1 + item.d2 + item.d3 + item.d4;
  });

  const omsetSummaryRows = Array.from(omsetByUserMap.values());
  const grandTotalOmset = omsetSummaryRows.reduce((s, r) => s + r.total, 0);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventName.trim()) return;
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newEventName }),
      });
      if (!res.ok) throw new Error('Gagal membuat edisi event baru');
      toast.success(`Edisi "${newEventName}" dibuat & diaktifkan!`);
      setNewEventName('');
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchedule(true);
    try {
      const res = await fetch('/api/events', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ startDate: startDateInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan jadwal event');
      toast.success('Jadwal event (Kamis–Minggu) berhasil disimpan!');
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleSendOmsetReminder = async () => {
    setSendingReminder(true);
    try {
      const res = await fetch('/api/omset/reminder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim reminder');
      toast.success(data.message || 'Reminder dikirim ke Telegram!');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSendingReminder(false);
    }
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const financeRows = bookings.map((b, idx) => ({
      No: idx + 1,
      Stand: b.booth?.name || '-',
      Kategori: b.booth?.category || '-',
      Tenant: b.user?.standName || b.user?.name || '-',
      Pemilik: b.user?.name || '-',
      Username: b.user?.username || '-',
      Produk: b.products || '-',
      Status: b.status?.toUpperCase(),
      Metode: b.paymentMethod || '-',
      'Harga Sewa (Rp)': Number(b.price || 0),
      'DP (Rp)': Number(b.dpAmount || 0),
      'Total Dibayar (Rp)': Number(b.paidAmount || 0),
      'Refund (Rp)': Number(b.refundAmount || 0),
      'Check-in': b.checkedInAt ? new Date(b.checkedInAt).toLocaleString('id-ID') : 'Belum',
    }));
    const ws1 = XLSX.utils.json_to_sheet(financeRows);
    XLSX.utils.book_append_sheet(wb, ws1, 'Keuangan & Stand');

    const omsetExcel = omsetSummaryRows.map((r, idx) => ({
      No: idx + 1,
      'Nama Stand': r.standName,
      Pemilik: r.name,
      Asal: r.origin,
      'Hari 1 - Kamis (Rp)': r.d1,
      "Hari 2 - Jum'at (Rp)": r.d2,
      'Hari 3 - Sabtu (Rp)': r.d3,
      'Hari 4 - Minggu (Rp)': r.d4,
      'Total Omset (Rp)': r.total,
    }));
    const ws2 = XLSX.utils.json_to_sheet(omsetExcel);
    XLSX.utils.book_append_sheet(wb, ws2, 'Omset Harian');

    const alumniRows = users
      .filter((u) => u.role !== 'ADMIN')
      .map((u, idx) => ({
        No: idx + 1,
        Username: u.username,
        'Nama Pemilik': u.name,
        'Nama Stand': u.standName || '-',
        'No HP': u.phone || '-',
        'Asal / Keterangan': u.origin || '-',
        'Jumlah Stand': u.boothCount || 0,
        'Total Omset (Rp)': Number(u.totalOmset || 0),
      }));
    const ws3 = XLSX.utils.json_to_sheet(alumniRows);
    XLSX.utils.book_append_sheet(wb, ws3, 'Database Alumni Tenant');

    const safeFileName = eventName.replace(/[^a-zA-Z0-9-_]+/g, '_');
    XLSX.writeFile(wb, `Laporan_Bazar_${safeFileName}.xlsx`);
    toast.success('File Excel berhasil diunduh!');
  };

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14);
    doc.text(`LAPORAN BAZAR ${eventName.toUpperCase()} - AGNIA CARE IDRISIYYAH`, 14, 16);
    doc.setFontSize(10);
    doc.text(
      `Total Masuk Bersih: Rp ${totalMasukBersih.toLocaleString('id-ID')} (TF: Rp ${totalMasukTF.toLocaleString('id-ID')} | Cash: Rp ${totalMasukCash.toLocaleString('id-ID')}) | Grand Total Omset Tenant: Rp ${grandTotalOmset.toLocaleString('id-ID')}`,
      14,
      23
    );

    autoTable(doc, {
      startY: 28,
      head: [['No', 'Stand', 'Tenant', 'Produk', 'Status', 'Metode', 'Harga', 'Dibayar', 'Check-in']],
      body: bookings.map((b, i) => [
        i + 1,
        b.booth?.name || '-',
        b.user?.standName || b.user?.name || '-',
        b.products || '-',
        b.status?.toUpperCase(),
        b.paymentMethod || '-',
        `Rp ${Number(b.price || 0).toLocaleString('id-ID')}`,
        `Rp ${Number(b.paidAmount || 0).toLocaleString('id-ID')}`,
        b.checkedInAt ? new Date(b.checkedInAt).toLocaleString('id-ID') : 'Belum',
      ]),
    });

    const nextY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 12 : 100;
    doc.setFontSize(12);
    doc.text('Rekap Omset Harian Tenant', 14, nextY);

    autoTable(doc, {
      startY: nextY + 4,
      head: [['No', 'Stand', 'Pemilik', 'Kamis', "Jum'at", 'Sabtu', 'Minggu', 'Total Omset']],
      body: omsetSummaryRows.map((r, i) => [
        i + 1,
        r.standName,
        r.name,
        `Rp ${r.d1.toLocaleString('id-ID')}`,
        `Rp ${r.d2.toLocaleString('id-ID')}`,
        `Rp ${r.d3.toLocaleString('id-ID')}`,
        `Rp ${r.d4.toLocaleString('id-ID')}`,
        `Rp ${r.total.toLocaleString('id-ID')}`,
      ]),
    });

    const safeFileName = eventName.replace(/[^a-zA-Z0-9-_]+/g, '_');
    doc.save(`Laporan_Bazar_${safeFileName}.pdf`);
    toast.success('File PDF berhasil diunduh!');
  };

  return (
    <div className="grid gap-4">
      {/* Header & Export Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">Omset &amp; LPJ</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="min-h-[44px] px-4 rounded-2xl bg-white hover:bg-[#F4F6F3] border-[1.5px] border-[#E3E8E4] text-xs sm:text-sm font-bold text-[#0E1F1A] flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#10B981]" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="min-h-[44px] px-4 rounded-2xl bg-white hover:bg-[#F4F6F3] border-[1.5px] border-[#E3E8E4] text-xs sm:text-sm font-bold text-[#0E1F1A] flex items-center gap-2 cursor-pointer"
          >
            <FileText className="h-4 w-4 text-[#FF7A59]" />
            Export PDF (.pdf)
          </button>
        </div>
      </div>

      {/* 2 KPI Cards matching BazaarSpace Admin.html */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="fresh-hero p-5">
          <div className="text-xs font-medium text-white/80">Total Masuk Bersih</div>
          <div className="text-3xl font-extrabold tracking-tight mt-1 tabular-nums">
            Rp {totalMasukBersih.toLocaleString('id-ID')}
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            <span className="fresh-pill bg-white/15! text-white!">
              Transfer (TF) Rp {totalMasukTF.toLocaleString('id-ID')}
            </span>
            <span className="fresh-pill bg-white/15! text-white!">
              Cash Rp {totalMasukCash.toLocaleString('id-ID')}
            </span>
            {totalRefund > 0 && (
              <span className="fresh-pill bg-[#FFEDE7]/90! text-[#A63A1B]!">
                Refund Rp {totalRefund.toLocaleString('id-ID')}
              </span>
            )}
          </div>
        </div>

        <div className="fresh-card p-5 flex flex-col justify-center">
          <div className="text-xs font-bold text-[#66746E]">Grand Total Omset Tenant</div>
          <div className="text-3xl font-extrabold tracking-tight text-[#0E1F1A] mt-1 tabular-nums">
            Rp {grandTotalOmset.toLocaleString('id-ID')}
          </div>
          <div className="text-xs text-[#66746E] mt-2">
            Edisi aktif: <b className="text-[#0E1F1A]">{eventName}</b>
          </div>
        </div>
      </div>

      {/* Jadwal Operasional Event Aktif */}
      <div className="fresh-card p-4.5 grid gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[#0E1F1A]">
            Jadwal Operasional Event Aktif
          </h3>
          <p className="text-xs text-[#66746E] mt-0.5">
            {startDateInput && /^\d{4}-\d{2}-\d{2}$/.test(startDateInput) ? (
              <>
                Jadwal aktif: <b className="text-[#0E1F1A]">Kamis {formatDateIndo(startDateInput)}</b>{' '}
                s/d <b className="text-[#0E1F1A]">Minggu {formatDateIndo(addDaysToDateStr(startDateInput, 3))}</b>
              </>
            ) : (
              'Atur tanggal Hari 1 (Kamis) agar input omset tenant & reminder bot otomatis sesuai jadwal.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <form onSubmit={handleSaveSchedule} className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                Hari 1 (Kamis)
              </label>
              <input
                type="date"
                value={startDateInput}
                onChange={(e) => setStartDateInput(e.target.value)}
                className="fresh-field"
              />
            </div>
            <button
              type="submit"
              disabled={savingSchedule}
              className="min-h-[46px] px-5 rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {savingSchedule ? 'Menyimpan...' : 'Simpan Jadwal'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleSendOmsetReminder}
            disabled={sendingReminder}
            className="min-h-[46px] px-5 rounded-2xl bg-[#FFEDE7] hover:bg-[#ffdcd1] text-[#A63A1B] text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {sendingReminder ? 'Mengirim...' : 'Kirim Reminder Omset ke Bot'}
          </button>
        </div>
      </div>

      {/* Rekap Omset Harian Tenant */}
      <div className="fresh-card p-4.5 grid gap-3">
        <h3 className="text-base font-extrabold text-[#0E1F1A]">Rekap Omset Harian Tenant</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E3E8E4] text-[11px] font-bold text-[#66746E] uppercase">
                <th className="py-2.5 px-2">Stand</th>
                <th className="py-2.5 px-2">Pemilik</th>
                <th className="py-2.5 px-2">Asal</th>
                <th className="py-2.5 px-2 text-right">Kamis</th>
                <th className="py-2.5 px-2 text-right">Jum&apos;at</th>
                <th className="py-2.5 px-2 text-right">Sabtu</th>
                <th className="py-2.5 px-2 text-right">Minggu</th>
                <th className="py-2.5 px-2 text-right">Total Omset</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F3F1]">
              {omsetSummaryRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#66746E]">
                    Belum ada laporan omset harian dari tenant.
                  </td>
                </tr>
              ) : (
                omsetSummaryRows.map((r) => (
                  <tr key={r.userId} className="hover:bg-[#F6F8F6]/70">
                    <td className="py-2.5 px-2 font-bold text-[#0E1F1A]">{r.standName}</td>
                    <td className="py-2.5 px-2 text-[#66746E]">{r.name}</td>
                    <td className="py-2.5 px-2 text-[#66746E]">{r.origin}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      Rp {r.d1.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      Rp {r.d2.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      Rp {r.d3.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      Rp {r.d4.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-2 text-right font-extrabold tabular-nums text-[#0A6B49]">
                      Rp {r.total.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Buat Edisi Qini Nasional Baru */}
      <form onSubmit={handleCreateEvent} className="fresh-card p-4.5 grid gap-2.5">
        <h3 className="text-base font-extrabold text-[#0E1F1A]">Buat Edisi Qini Nasional Baru</h3>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            placeholder="Contoh: Qini Nasional ke-165"
            value={newEventName}
            onChange={(e) => setNewEventName(e.target.value)}
            className="fresh-field flex-1"
          />
          <button
            type="submit"
            className="min-h-[46px] px-5 rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-sm font-bold cursor-pointer shrink-0"
          >
            Aktifkan Edisi
          </button>
        </div>
      </form>
    </div>
  );
}
