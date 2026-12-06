'use client';

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Store, Check, Eye, EyeOff, Map as MapIcon } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';

export default function LoginPage() {
  const { login, user, loading, clearError } = useAuthStore();
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const telegramUsername = process.env.NEXT_PUBLIC_ADMIN_TELEGRAM || 'panitia_qini';
  const telegramUrl = `https://t.me/${telegramUsername}?text=${encodeURIComponent(
    'Assalamualaikum Panitia Bazar Qini Nasional Pesantren Idrisiyyah (Agnia Care), saya ingin mendaftar akun tenant untuk bazar.'
  )}`;

  useEffect(() => {
    if (user) {
      if (user.isTempPassword) {
        router.push('/dashboard');
      } else {
        router.push('/dashboard');
      }
    }
  }, [user, router]);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error('Username dan kata sandi harus diisi.');
      return;
    }

    const success = await login(username, password);
    if (success) {
      toast.success('Login berhasil! Membuka portal tenant...');
    } else {
      const authErr = useAuthStore.getState().error;
      toast.error(authErr || 'Username atau kata sandi salah.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#0B2B24]">
      <Toaster position="top-center" />

      {/* Left / Top Deep Forest Hero */}
      <div
        className="relative overflow-hidden text-white px-7 pt-10 pb-16 lg:flex-1 lg:flex lg:flex-col lg:justify-center lg:p-14"
        style={{
          background: 'linear-gradient(145deg, #0B2B24 0%, #134B3E 65%, #1B6B59 100%)',
        }}
      >
        <div
          className="absolute -right-24 -top-28 w-72 h-72 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(255,122,89,0.55), transparent 65%)',
          }}
        />
        <div className="relative z-10 max-w-lg">
          <div className="flex items-center gap-2.5 font-extrabold text-lg mb-7">
            <div
              className="w-10 h-10 rounded-[14px] grid place-items-center text-[#04281e]"
              style={{ background: 'linear-gradient(135deg, #10B981, #34E0A5)' }}
            >
              <Store className="h-5 w-5" />
            </div>
            <span>BazaarSpace</span>
          </div>

          <h1 className="text-3xl lg:text-[2.7rem] font-extrabold leading-[1.15] tracking-tight">
            Jualan di bazar,
            <br />
            jadi lebih gampang.
          </h1>

          <ul className="mt-5 grid gap-2.5 text-sm font-semibold text-white/95">
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#34E0A5]/20 text-[#34E0A5] grid place-items-center shrink-0">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
              Check-in kehadiran sekali tap
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#34E0A5]/20 text-[#34E0A5] grid place-items-center shrink-0">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
              Catat omset harian tanpa ribet
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#34E0A5]/20 text-[#34E0A5] grid place-items-center shrink-0">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
              Lihat denah stand secara live
            </li>
          </ul>
        </div>
      </div>

      {/* Right / Bottom White Card */}
      <form
        onSubmit={handleSubmit}
        className="relative -mt-8 lg:mt-0 flex-1 lg:flex-none lg:w-[480px] bg-white rounded-t-[30px] lg:rounded-none px-6 py-7 lg:p-14 flex flex-col justify-center gap-3.5"
      >
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">Masuk</h2>
          <p className="text-sm text-[#66746E] mt-0.5">Pakai akun yang diberikan panitia.</p>
        </div>

        <div>
          <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">Username</label>
          <input
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            placeholder="contoh: kedaimimih"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="fresh-field min-h-[52px]"
          />
        </div>

        <div>
          <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">Kata sandi</label>
          <div className="flex gap-2">
            <input
              type={showPw ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="fresh-field min-h-[52px] flex-1"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label="Lihat kata sandi"
              className="min-h-[52px] px-4 rounded-2xl border-[1.5px] border-[#E3E8E4] bg-white text-[#0E1F1A] hover:bg-[#F4F6F3] transition-colors cursor-pointer grid place-items-center"
            >
              {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <button
          disabled={loading}
          type="submit"
          className="mt-1 w-full min-h-[52px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Memproses...' : 'Masuk'}
        </button>

        <Link
          href="/"
          className="w-full min-h-[52px] rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] hover:bg-[#F4F6F3] text-[#0E1F1A] font-bold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <MapIcon className="h-4 w-4 text-[#66746E]" />
          Lihat denah tanpa masuk
        </Link>

        <p className="text-center text-sm text-[#66746E] mt-1">
          Belum punya akun?{' '}
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0B8F63] font-bold hover:underline"
          >
            Hubungi panitia
          </a>
        </p>
      </form>
    </div>
  );
}
