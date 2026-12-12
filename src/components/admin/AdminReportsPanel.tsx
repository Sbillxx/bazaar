'use client';

import React, { useState, useEffect, useCallback } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from 'react-hot-toast';
import { FileSpreadsheet, FileText, Send, GraduationCap, UserPlus, Search } from 'lucide-react';
import { addDaysToDateStr, formatDateIndo } from '@/lib/event-days';
import { exportStyledWorkbook } from '@/lib/excel-export';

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
  const [alumniList, setAlumniList] = useState<any[]>([]);
  const [alumniEvents, setAlumniEvents] = useState<any[]>([]);
  const [alumniSearch, setAlumniSearch] = useState('');
  const [alumniEditionFilter, setAlumniEditionFilter] = useState('all');
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [evRes, bkRes, omRes, usRes, alRes] = await Promise.all([
        fetch('/api/events'),
        fetch('/api/bookings', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/omset', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/users?scope=alumni', { headers: { Authorization: `Bearer ${token}` } }),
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
      if (alRes.ok) {
        const alData = await alRes.json();
        setAlumniList(Array.isArray(alData.alumni) ? alData.alumni : []);
        setAlumniEvents(Array.isArray(alData.events) ? alData.events : []);
      }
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
    const financeRows = bookings.map((b, idx) => ({
      no: idx + 1,
      stand: b.booth?.name || '-',
      category: b.booth?.category || '-',
      tenant: b.user?.standName || b.user?.name || '-',
      owner: b.user?.name || '-',
      username: b.user?.username || '-',
      products: b.products || '-',
      status: b.status?.toUpperCase() || '-',
      method: b.paymentMethod || '-',
      price: Number(b.price || 0),
      dp: Number(b.dpAmount || 0),
      paid: Number(b.paidAmount || 0),
      refund: Number(b.refundAmount || 0),
      checkin: b.checkedInAt ? new Date(b.checkedInAt).toLocaleString('id-ID') : 'Belum',
    }));

    const omsetRows = omsetSummaryRows.map((r, idx) => ({
      no: idx + 1,
      standName: r.standName,
      name: r.name,
      origin: r.origin,
      d1: r.d1,
      d2: r.d2,
      d3: r.d3,
      d4: r.d4,
      total: r.total,
    }));

    const alumniData =
      alumniList.length > 0
        ? buildAlumniExportRows(alumniList)
        : users
            .filter((u) => u.role !== 'ADMIN')
            .map((u, idx) => ({
              no: idx + 1,
              username: u.username,
              standName: u.standName || '-',
              owner: u.name,
              origin: u.origin || '-',
              phone: u.phone || '-',
              history: eventName,
              editionCount: 1,
              totalAllOmset: Number(u.totalOmset || 0),
            }));

    const safeFileName = eventName.replace(/[^a-zA-Z0-9-_]+/g, '_');
    exportStyledWorkbook(`Laporan_Bazar_${safeFileName}.xlsx`, [
      {
        sheetName: 'Keuangan & Stand',
        title: `LAPORAN KEUANGAN & STAND — ${eventName.toUpperCase()}`,
        columns: [
          { key: 'no', header: 'No', align: 'center', minWidth: 6 },
          { key: 'stand', header: 'Stand', align: 'center', minWidth: 9 },
          { key: 'category', header: 'Kategori', minWidth: 14 },
          { key: 'tenant', header: 'Nama Stand / Tenant', minWidth: 20 },
          { key: 'owner', header: 'Pemilik', minWidth: 16 },
          { key: 'username', header: 'Username', minWidth: 14 },
          { key: 'products', header: 'Produk', minWidth: 18 },
          { key: 'status', header: 'Status', align: 'center', minWidth: 11 },
          { key: 'method', header: 'Metode', align: 'center', minWidth: 10 },
          { key: 'price', header: 'Harga Sewa (Rp)', isCurrency: true, minWidth: 16 },
          { key: 'dp', header: 'DP (Rp)', isCurrency: true, minWidth: 14 },
          { key: 'paid', header: 'Total Dibayar (Rp)', isCurrency: true, minWidth: 18 },
          { key: 'refund', header: 'Refund (Rp)', isCurrency: true, minWidth: 14 },
          { key: 'checkin', header: 'Check-in', minWidth: 18 },
        ],
        rows: financeRows,
        summaryRow: {
          no: '',
          stand: 'TOTAL',
          price: financeRows.reduce((s, r) => s + r.price, 0),
          dp: financeRows.reduce((s, r) => s + r.dp, 0),
          paid: financeRows.reduce((s, r) => s + r.paid, 0),
          refund: financeRows.reduce((s, r) => s + r.refund, 0),
        },
      },
      {
        sheetName: 'Omset Harian',
        title: `REKAP OMSET HARIAN TENANT — ${eventName.toUpperCase()}`,
        columns: [
          { key: 'no', header: 'No', align: 'center', minWidth: 6 },
          { key: 'standName', header: 'Nama Stand', minWidth: 22 },
          { key: 'name', header: 'Pemilik', minWidth: 16 },
          { key: 'origin', header: 'Asal', minWidth: 18 },
          { key: 'd1', header: 'Hari 1 - Kamis (Rp)', isCurrency: true, minWidth: 18 },
          { key: 'd2', header: "Hari 2 - Jum'at (Rp)", isCurrency: true, minWidth: 18 },
          { key: 'd3', header: 'Hari 3 - Sabtu (Rp)', isCurrency: true, minWidth: 18 },
          { key: 'd4', header: 'Hari 4 - Minggu (Rp)', isCurrency: true, minWidth: 18 },
          { key: 'total', header: 'Total Omset (Rp)', isCurrency: true, minWidth: 20 },
        ],
        rows: omsetRows,
        summaryRow: {
          no: '',
          standName: 'GRAND TOTAL OMSET',
          d1: omsetRows.reduce((s, r) => s + r.d1, 0),
          d2: omsetRows.reduce((s, r) => s + r.d2, 0),
          d3: omsetRows.reduce((s, r) => s + r.d3, 0),
          d4: omsetRows.reduce((s, r) => s + r.d4, 0),
          total: grandTotalOmset,
        },
      },
      {
        sheetName: 'Database Alumni Tenant',
        title: 'DIREKTORI & RIWAYAT ALUMNI BAZAR QINI NASIONAL',
        columns: [
          { key: 'no', header: 'No', align: 'center', minWidth: 6 },
          { key: 'username', header: 'Username', minWidth: 14 },
          { key: 'standName', header: 'Nama Stand', minWidth: 20 },
          { key: 'owner', header: 'Pemilik', minWidth: 16 },
          { key: 'origin', header: 'Asal / Keterangan', minWidth: 18 },
          { key: 'phone', header: 'No HP / WhatsApp', minWidth: 16 },
          { key: 'history', header: 'Riwayat Edisi & Stand', minWidth: 34, maxWidth: 60 },
          { key: 'editionCount', header: 'Jml Edisi', align: 'center', minWidth: 11 },
          { key: 'totalAllOmset', header: 'Total Omset Lintas Edisi (Rp)', isCurrency: true, minWidth: 24 },
        ],
        rows: alumniData,
        summaryRow: {
          no: '',
          username: 'TOTAL',
          standName: `${alumniData.length} Alumni`,
          totalAllOmset: alumniData.reduce((s, r) => s + Number(r.totalAllOmset || 0), 0),
        },
      },
    ]);
    toast.success('File Excel LPJ rapi berhasil diunduh!');
  };

  const filteredAlumni = alumniList.filter((a) => {
    const q = alumniSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (a.name || '').toLowerCase().includes(q) ||
      (a.standName || '').toLowerCase().includes(q) ||
      (a.username || '').toLowerCase().includes(q) ||
      (a.origin || '').toLowerCase().includes(q) ||
      (a.history || []).some(
        (h: any) =>
          (h.eventName || '').toLowerCase().includes(q) ||
          (h.standCodes || []).join(' ').toLowerCase().includes(q)
      );

    const matchesEdition =
      alumniEditionFilter === 'all' ||
      (a.history || []).some((h: any) => h.eventId === alumniEditionFilter);

    return matchesSearch && matchesEdition;
  });

  const buildAlumniExportRows = (list: any[]) =>
    list.map((a, idx) => ({
      no: idx + 1,
      username: a.username,
      standName: a.standName || '-',
      owner: a.name,
      origin: a.origin || '-',
      phone: a.phone || '-',
      history: (a.history || [])
        .map(
          (h: any) =>
            `${h.eventName}${h.standCodes?.length ? ` (Stand ${h.standCodes.join(', ')})` : ''} [Omset Rp ${Number(h.totalOmset || 0).toLocaleString('id-ID')}]`
        )
        .join(' | '),
      editionCount: (a.history || []).length,
      totalAllOmset: Number(a.totalAllOmset || 0),
    }));

  const handleExportAlumniExcel = () => {
    const rows = buildAlumniExportRows(filteredAlumni);
    exportStyledWorkbook(`Direktori_Alumni_Qini_${new Date().toISOString().slice(0, 10)}.xlsx`, [
      {
        sheetName: 'Riwayat Alumni',
        title: 'DIREKTORI & RIWAYAT ALUMNI BAZAR QINI NASIONAL',
        subtitle: `Total: ${rows.length} Alumni · Diekspor pada ${new Date().toLocaleString('id-ID')} · Agnia Care Idrisiyyah`,
        columns: [
          { key: 'no', header: 'No', align: 'center', minWidth: 6 },
          { key: 'username', header: 'Username', minWidth: 14 },
          { key: 'standName', header: 'Nama Stand', minWidth: 20 },
          { key: 'owner', header: 'Pemilik', minWidth: 16 },
          { key: 'origin', header: 'Asal / Keterangan', minWidth: 18 },
          { key: 'phone', header: 'No HP / WhatsApp', minWidth: 16 },
          { key: 'history', header: 'Riwayat Edisi & Stand', minWidth: 34, maxWidth: 60 },
          { key: 'editionCount', header: 'Jumlah Edisi', align: 'center', minWidth: 13 },
          { key: 'totalAllOmset', header: 'Total Omset Lintas Edisi (Rp)', isCurrency: true, minWidth: 26 },
        ],
        rows,
        summaryRow: {
          no: '',
          username: 'TOTAL',
          standName: `${rows.length} Alumni`,
          totalAllOmset: rows.reduce((s, r) => s + Number(r.totalAllOmset || 0), 0),
        },
      },
    ]);
    toast.success('File Excel Alumni rapi berhasil diunduh!');
  };

  const handleEnrollAlumni = async (userId: string, label: string) => {
    if (!token || enrollingId) return;
    setEnrollingId(userId);
    try {
      const res = await fetch('/api/users/enroll', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengikutkan alumni');
      toast.success(`${label} ditambahkan ke peserta ${data.eventName}!`);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setEnrollingId(null);
    }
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

      {/* Direktori & Riwayat Alumni Lintas Edisi */}
      <div className="fresh-card p-4.5 grid gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E3E8E4] pb-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-[#0B2B24]" />
            <div>
              <h3 className="text-base font-extrabold text-[#0E1F1A]">
                Direktori &amp; Riwayat Alumni Lintas Edisi ({filteredAlumni.length})
              </h3>
              <p className="text-xs text-[#66746E]">
                Histori semua tenant dari seluruh edisi Qini Nasional beserta nomor stand &amp; total
                omsetnya.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportAlumniExcel}
            className="min-h-[40px] px-4 rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Alumni (.xlsx)
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#66746E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari alumni, nama stand, edisi, atau nomor tenda..."
              value={alumniSearch}
              onChange={(e) => setAlumniSearch(e.target.value)}
              className="fresh-field pl-9"
            />
          </div>
          <select
            value={alumniEditionFilter}
            onChange={(e) => setAlumniEditionFilter(e.target.value)}
            className="fresh-field sm:w-64 font-bold"
          >
            <option value="all">Semua Edisi ({alumniList.length} alumni)</option>
            {alumniEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                Pernah ikut: {ev.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#E3E8E4] text-[11px] uppercase tracking-wider text-[#66746E]">
                <th className="py-2.5 px-2">Alumni / Stand</th>
                <th className="py-2.5 px-2">Kontak &amp; Asal</th>
                <th className="py-2.5 px-2">Riwayat Edisi &amp; Tenda</th>
                <th className="py-2.5 px-2 text-right">Total Omset</th>
                <th className="py-2.5 px-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF]">
              {filteredAlumni.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#66746E] text-xs">
                    Belum ada data alumni yang cocok.
                  </td>
                </tr>
              ) : (
                filteredAlumni.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F6F8F6]/70">
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#EEF2EF] border border-[#E3E8E4] overflow-hidden grid place-items-center font-extrabold text-xs text-[#0B2B24] shrink-0">
                          {a.avatarUrl ? (
                            <img src={a.avatarUrl} alt={a.name} className="w-full h-full object-cover" />
                          ) : (
                            (a.name || a.username || 'A').charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-[#0E1F1A]">{a.standName || a.name}</div>
                          <div className="text-xs text-[#66746E]">
                            {a.name} · <span className="font-mono">@{a.username}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-xs text-[#66746E]">
                      <div>{a.origin || '-'}</div>
                      <div>{a.phone || '-'}</div>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(a.history || []).map((h: any) => (
                          <span
                            key={h.eventId}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#EEF2EF] text-[#0E1F1A] text-[11px] font-bold"
                          >
                            {h.eventName}
                            {h.standCodes?.length > 0 && (
                              <span className="text-[#0B8F63]">· Stand {h.standCodes.join(', ')}</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-extrabold tabular-nums text-[#0A6B49]">
                      Rp {Number(a.totalAllOmset || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {a.isInActiveEvent ? (
                        <span className="fresh-pill fresh-pill-ok text-[11px]!">Aktif di Edisi Ini</span>
                      ) : (
                        <button
                          type="button"
                          disabled={enrollingId === a.id}
                          onClick={() => handleEnrollAlumni(a.id, a.standName || a.name)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] text-xs font-bold text-[#1E40AF] cursor-pointer disabled:opacity-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {enrollingId === a.id ? 'Menambah...' : 'Ikutkan ke Edisi Ini'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
