'use client';

import React, { useState, useEffect } from 'react';
import { useAdminAuthStore } from '../../../store/authStore';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Map as MapIcon } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';

export default function AdminLoginPage() {
  const { login, user, loading, initialize, clearError } = useAdminAuthStore();
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    initialize();
    clearError();
  }, [initialize, clearError]);

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      router.push('/admin');
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error('Username dan password Admin harus diisi.');
      return;
    }

    const success = await login(username, password);
    if (success) {
      toast.success('Login Admin berhasil! Membuka Panel Panitia...');
      router.push('/admin');
    } else {
      const authErr = useAdminAuthStore.getState().error;
      toast.error(authErr || 'Username atau password Admin salah.');
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-[#F4F6F3]">
      <Toaster position="top-center" />

      {/* Hero Column matching BazaarSpace Admin.html */}
      <div
        className="relative overflow-hidden text-white p-8 lg:p-14 flex flex-col justify-center"
        style={{
          background: 'linear-gradient(145deg, #0B2B24, #134B3E 60%, #1B6B59)',
        }}
      >
        <div
          className="absolute -right-24 -top-24 w-72 h-72 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(255,122,89,0.5), transparent 65%)',
          }}
        />
        <div className="relative z-10 max-w-xl">
          <div className="flex items-center gap-2.5 font-extrabold text-base">
            <span
              className="w-10 h-10 rounded-[14px] grid place-items-center text-[#04281e]"
              style={{ background: 'linear-gradient(135deg, #10B981, #34E0A5)' }}
            >
              <MapIcon className="h-5 w-5" />
            </span>
            <span>BazaarSpace Panitia</span>
          </div>

          <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight leading-[1.15] mt-7 mb-4">
            Satu panel untuk denah, pembayaran, dan laporan event.
          </h1>

          <ul className="pl-5 list-disc space-y-1.5 text-sm font-medium text-white/90">
            <li>Atur denah dan aset booth langsung di kanvas</li>
            <li>Catat DP, pelunasan, dan refund per tenant</li>
            <li>Buat akun tenant dan kirim lewat Telegram</li>
            <li>Rekap omset harian, export Excel dan PDF</li>
          </ul>
        </div>
      </div>

      {/* Form Column */}
      <div className="p-6 lg:p-10 flex items-center justify-center">
        <form onSubmit={handleSubmit} className="fresh-card w-full max-w-[420px] p-6 sm:p-7 grid gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">
              Masuk Panel Admin
            </h2>
            <p className="text-xs text-[#66746E] mt-0.5">Khusus panitia BazaarSpace.</p>
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">Username</label>
            <input
              type="text"
              required
              placeholder="admin"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="fresh-field"
            />
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">Password</label>
            <div className="flex gap-2">
              <input
                type={showPw ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="fresh-field flex-1"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] text-xs font-bold text-[#0E1F1A] hover:bg-[#F4F6F3] cursor-pointer"
              >
                {showPw ? 'Sembunyi' : 'Lihat'}
              </button>
            </div>
          </div>

          <button
            disabled={loading}
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Memproses...' : 'Masuk Panel Admin'}
          </button>

          <Link
            href="/"
            className="text-center text-xs font-semibold text-[#66746E] hover:text-[#0E1F1A]"
          >
            ← Halaman Denah Publik
          </Link>
        </form>
      </div>
    </div>
  );
}
