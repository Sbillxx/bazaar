'use client';

import React from 'react';
import Link from 'next/link';
import { Store, Send, ArrowLeft } from 'lucide-react';

export default function RegisterInfoPage() {
  const telegramUsername = process.env.NEXT_PUBLIC_ADMIN_TELEGRAM || 'panitia_qini';
  const telegramUrl = `https://t.me/${telegramUsername}?text=${encodeURIComponent(
    'Assalamualaikum Panitia Bazar Qini Nasional Pesantren Idrisiyyah (Agnia Care), saya ingin mendaftar akun tenant.'
  )}`;

  return (
    <div className="min-h-screen bg-[#F4F6F3] flex flex-col justify-center items-center p-4">
      <div className="fresh-card w-full max-w-md p-7 text-center flex flex-col items-center gap-4">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl text-[#04281e]"
          style={{ background: 'linear-gradient(135deg, #10B981, #34E0A5)' }}
        >
          <Store className="h-6 w-6" />
        </div>

        <div>
          <h1 className="text-xl font-extrabold text-[#0E1F1A]">Pendaftaran Tenant Bazar Qini</h1>
          <p className="text-xs text-[#66746E] mt-2 leading-relaxed">
            Pembuatan akun tenant dilakukan langsung oleh Admin Panitia{' '}
            <strong className="text-[#0B8F63]">Agnia Care Pesantren Idrisiyyah</strong> agar terverifikasi.
            Silakan hubungi admin melalui Telegram untuk mendapatkan username &amp; kata sandi sementara.
          </p>
        </div>

        <a
          href={telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-sm font-bold text-[#04281e] transition-colors"
        >
          <Send className="h-4 w-4" />
          Hubungi Admin via Telegram
        </a>

        <Link
          href="/login"
          className="flex items-center gap-1.5 text-xs font-bold text-[#66746E] hover:text-[#0E1F1A] mt-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Sudah punya akun? Masuk di sini
        </Link>
      </div>
    </div>
  );
}
