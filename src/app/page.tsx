'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useAuthStore } from '../store/authStore';
import { useBoothStore, Booth } from '../store/boothStore';
import { useSocket } from '../hooks/useSocket';
import Header from '../components/ui/Header';
import SearchFilterBar from '../components/ui/SearchFilterBar';
import GlassModal from '../components/ui/GlassModal';
import { Toaster } from 'react-hot-toast';
import { Check, MessageCircle, Store } from 'lucide-react';
import Link from 'next/link';

const InteractiveCanvas = dynamic(
  () => import('../components/canvas/InteractiveCanvas'),
  { ssr: false }
);
const MiniMap = dynamic(
  () => import('../components/canvas/MiniMap'),
  { ssr: false }
);
const ZoomControls = dynamic(
  () => import('../components/canvas/ZoomControls'),
  { ssr: false }
);

export default function PublicPreviewPage() {
  const { user, initialize } = useAuthStore();
  const { fetchBooths, fetchLayout, setSelectedBoothId } = useBoothStore();

  useSocket();

  const [activeBooth, setActiveBooth] = useState<Booth | null>(null);

  useEffect(() => {
    initialize();
    fetchBooths();
    fetchLayout();
  }, [initialize, fetchBooths, fetchLayout]);

  const handleBoothSelect = (booth: Booth) => {
    setActiveBooth(booth);
  };

  const handleCloseDetail = () => {
    setSelectedBoothId(null);
    setActiveBooth(null);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(price);
  };

  const getStatusMeta = (status: string) => {
    switch (status) {
      case 'available':
        return {
          label: 'Tersedia',
          pillCls: 'bg-[#FFFFFF] border border-[#8FA098] text-[#2A3B35]',
          boxBg: '#FFFFFF',
          boxBorder: '#8FA098',
          dashed: true,
        };
      case 'pending':
      case 'dp':
        return {
          label: 'Pending',
          pillCls: 'bg-[#FFF1C2] text-[#7A5A00]',
          boxBg: '#FFE9A8',
          boxBorder: '#E3B52B',
          dashed: false,
        };
      case 'lunas':
      case 'booked':
      case 'sold':
        return {
          label: 'Terisi',
          pillCls: 'bg-[#DDF6EA] text-[#0A6B49]',
          boxBg: '#BDEBD6',
          boxBorder: '#10B981',
          dashed: false,
        };
      default:
        return {
          label: 'Non-aktif',
          pillCls: 'bg-[#EFEDE6] text-[#5b5a52]',
          boxBg: '#C9CDCB',
          boxBorder: '#8D9591',
          dashed: false,
        };
    }
  };

  const isOwned = Boolean(user && activeBooth?.ownerId === user.id);

  return (
    <div className="min-h-screen bg-[#F4F6F3] text-[#0E1F1A] flex flex-col">
      <Toaster position="top-center" reverseOrder={false} />
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 md:px-8 flex flex-col">
        {/* Title Intro */}
        <div className="mb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0E1F1A]">
              Denah Bazar
            </h1>
            <p className="text-sm text-[#66746E] mt-0.5">
              Pantau stand secara live. Mau pesan? Ketuk stand yang kosong, lalu hubungi panitia.
            </p>
          </div>
          {user && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] px-4 py-2.5 text-xs font-bold text-white transition-colors self-start sm:self-auto"
            >
              <Store className="h-4 w-4 text-[#34E0A5]" />
              Buka Portal Tenant
            </Link>
          )}
        </div>

        {/* Filter Chips & Search */}
        <SearchFilterBar />

        {/* Interactive Stage Map */}
        <div className="relative flex-1">
          <InteractiveCanvas onBoothSelect={handleBoothSelect} currentUserId={user?.id} />
          <MiniMap />
          <ZoomControls />
        </div>

        <p className="text-center text-xs font-semibold text-[#66746E] mt-3">
          {user
            ? 'Stand milik Anda ditandai outline coral (ANDA).'
            : 'Update denah berlangsung otomatis secara real-time tanpa refresh.'}
        </p>
      </main>

      {/* Bottom Sheet / Modal Booth Detail */}
      <GlassModal isOpen={!!activeBooth} onClose={handleCloseDetail}>
        {activeBooth && (() => {
          const meta = getStatusMeta(activeBooth.status);
          const isTable = activeBooth.assetType === 'table';

          return (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-16 h-16 rounded-[20px] grid place-items-center font-extrabold text-xl text-[#0E1F1A] shrink-0"
                    style={{
                      backgroundColor: meta.boxBg,
                      border: `2.5px ${meta.dashed ? 'dashed' : 'solid'} ${meta.boxBorder}`,
                    }}
                  >
                    {activeBooth.name}
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold text-[#0E1F1A]">
                      {isTable ? 'Meja' : 'Tenda'} {activeBooth.name}
                    </h3>
                    <div className="text-sm font-medium text-[#66746E]">{activeBooth.category}</div>
                  </div>
                </div>
                <span className={`fresh-pill ${meta.pillCls}`}>{meta.label}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                  <small className="block text-[11px] font-bold text-[#66746E]">Harga sewa</small>
                  <b className="text-sm font-extrabold text-[#0E1F1A]">
                    {formatPrice(activeBooth.price)}
                  </b>
                </div>
                <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                  <small className="block text-[11px] font-bold text-[#66746E]">Ukuran</small>
                  <b className="text-sm font-extrabold text-[#0E1F1A]">
                    {Math.round(activeBooth.width)}×{Math.round(activeBooth.height)} px
                  </b>
                </div>
                <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                  <small className="block text-[11px] font-bold text-[#66746E]">Rotasi</small>
                  <b className="text-sm font-extrabold text-[#0E1F1A]">{activeBooth.rotation}°</b>
                </div>
                <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                  <small className="block text-[11px] font-bold text-[#66746E]">Penyewa</small>
                  <b className="text-sm font-extrabold text-[#0E1F1A] truncate block">
                    {activeBooth.ownerName || '—'}
                  </b>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                {isOwned ? (
                  <>
                    <div className="flex items-center gap-2.5 bg-[#DDF6EA] text-[#0A6B49] px-3.5 py-3 rounded-[14px] text-xs font-bold">
                      <Check className="h-4 w-4 shrink-0" />
                      <span>Ini stand Anda. Jangan lupa isi produk &amp; omsetnya ya.</span>
                    </div>
                    <Link
                      href="/dashboard"
                      className="w-full min-h-[50px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white font-bold text-sm flex items-center justify-center transition-colors"
                    >
                      Kelola stand saya
                    </Link>
                  </>
                ) : activeBooth.status === 'available' && !isTable ? (
                  <a
                    href={`https://t.me/${process.env.NEXT_PUBLIC_ADMIN_TELEGRAM || 'panitia_qini'}?text=${encodeURIComponent(
                      `Assalamualaikum Panitia Bazar Qini Nasional, saya berminat memilih tenda ${activeBooth.name} (${activeBooth.category}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[50px] rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Hubungi Panitia untuk Tenda {activeBooth.name}
                  </a>
                ) : (
                  <button
                    disabled
                    className="w-full min-h-[50px] rounded-2xl bg-[#F4F6F3] border border-[#E3E8E4] text-sm font-bold text-[#66746E] cursor-not-allowed"
                  >
                    {isTable
                      ? 'Aset fasilitas bazar'
                      : activeBooth.status === 'disabled'
                        ? 'Stand tidak tersedia'
                        : 'Stand sudah ditempati / dalam proses'}
                  </button>
                )}

                {user?.role === 'ADMIN' && (
                  <Link
                    href="/admin"
                    className="w-full min-h-[46px] rounded-2xl bg-[#0B2B24] text-white text-xs font-bold flex items-center justify-center"
                  >
                    Kelola / Assign di Panel Admin
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleCloseDetail}
                  className="w-full min-h-[48px] rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] hover:bg-[#F4F6F3] text-sm font-bold text-[#0E1F1A] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          );
        })()}
      </GlassModal>
    </div>
  );
}
