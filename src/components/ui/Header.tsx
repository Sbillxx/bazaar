'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useAuthStore, useAdminAuthStore } from '../../store/authStore';
import {
  LogOut,
  Shield,
  Store,
  ChevronDown,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';

export default function Header() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');

  const tenantAuth = useAuthStore();
  const adminAuth = useAdminAuthStore();
  const activeUser = isAdminRoute ? adminAuth.user : tenantAuth.user;

  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setProfileOpen(false);
    if (isAdminRoute) {
      adminAuth.logout();
      router.push('/admin/login');
    } else {
      tenantAuth.logout();
      router.push('/login');
    }
  };

  const displayTitle = activeUser ? activeUser.standName || activeUser.name : '';
  const initial = displayTitle ? displayTitle.charAt(0).toUpperCase() : 'B';

  return (
    <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-[#E3E8E4] px-4 py-3 md:px-8">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        {/* Brand Logo */}
        <Link href={isAdminRoute ? '/admin' : '/'} className="flex items-center gap-2.5">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-[13px] text-[#04281e] shadow-sm"
            style={{ background: 'linear-gradient(135deg, #10B981, #34E0A5)' }}
          >
            <Store className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-extrabold tracking-tight text-[#0E1F1A] leading-none">
              BazaarSpace
            </span>
            <span className="text-[11px] font-semibold text-[#66746E] mt-0.5 hidden sm:block">
              Qini Nasional • Agnia Care
            </span>
          </div>
        </Link>

        {/* Center Navigation */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
          {isAdminRoute ? (
            <span className="flex items-center gap-1.5 text-[#0B8F63]">
              <Shield className="h-4 w-4" />
              Panel Admin Panitia
            </span>
          ) : (
            <Link
              href="/"
              className={`transition-colors ${
                pathname === '/'
                  ? 'text-[#0B2B24] underline decoration-[#10B981] decoration-2 underline-offset-4'
                  : 'text-[#66746E] hover:text-[#0E1F1A]'
              }`}
            >
              Denah Bazar
            </Link>
          )}
        </nav>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          {isAdminRoute && (
            <Link
              href="/"
              target="_blank"
              className="hidden sm:flex items-center gap-1.5 rounded-2xl bg-[#F4F6F3] hover:bg-[#E3E8E4]/60 border border-[#E3E8E4] px-3.5 py-2 text-xs font-bold text-[#0E1F1A] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#66746E]" />
              Denah Publik
            </Link>
          )}

          {activeUser ? (
            isAdminRoute ? (
              <div className="flex items-center gap-2.5">
                <div className="hidden lg:flex flex-col text-right">
                  <span className="text-xs font-extrabold text-[#0E1F1A]">{activeUser.name}</span>
                  <span className="text-[10px] font-bold text-[#0A6B49] uppercase tracking-wider">
                    Administrator
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 rounded-2xl bg-[#FFEDE7] hover:bg-[#ffdcd1] px-3.5 py-2 text-xs font-bold text-[#A63A1B] transition-colors cursor-pointer"
                  title="Keluar"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Keluar</span>
                </button>
              </div>
            ) : (
              /* Tenant Profile Dropdown */
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  className="flex items-center gap-2.5 rounded-2xl bg-[#F4F6F3] hover:bg-[#E9EEEA] border border-[#E3E8E4] px-2.5 py-1.5 transition-colors cursor-pointer"
                >
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-xl font-extrabold text-xs text-white"
                    style={{ background: 'linear-gradient(135deg, #FF7A59, #FFB36B)' }}
                  >
                    {initial}
                  </div>
                  <div className="hidden sm:flex flex-col text-left">
                    <span className="text-xs font-extrabold text-[#0E1F1A] leading-tight">
                      {displayTitle}
                    </span>
                    <span className="text-[10px] font-semibold text-[#66746E] leading-tight">
                      @{activeUser.username}
                    </span>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-[#66746E]" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-[20px] bg-white border border-[#E3E8E4] shadow-xl py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-[#E3E8E4]">
                      <div className="text-xs font-extrabold text-[#0E1F1A] truncate">
                        {displayTitle}
                      </div>
                      <div className="text-[11px] font-semibold text-[#66746E] truncate">
                        @{activeUser.username} &middot; Tenant
                      </div>
                    </div>

                    <Link
                      href="/dashboard"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-[#0E1F1A] hover:bg-[#F4F6F3] transition-colors"
                    >
                      <Store className="h-4 w-4 text-[#10B981]" />
                      Pengaturan Tenant dan Omset
                    </Link>

                    <div className="border-t border-[#E3E8E4] mt-1 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-[#A63A1B] hover:bg-[#FFEDE7] transition-colors cursor-pointer text-left"
                      >
                        <LogOut className="h-4 w-4" />
                        Keluar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href={isAdminRoute ? '/admin/login' : '/login'}
                className="rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] px-4 py-2 text-xs sm:text-sm font-bold text-white transition-colors"
              >
                Masuk
              </Link>
              {!isAdminRoute && (
                <a
                  href={`https://t.me/${process.env.NEXT_PUBLIC_ADMIN_TELEGRAM || 'panitia_qini'}?text=${encodeURIComponent(
                    'Assalamualaikum Panitia Bazar Qini Nasional Idrisiyyah, saya ingin mendaftar akun tenant.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-2xl bg-[#DDF6EA] hover:bg-[#c8f0dd] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#0A6B49] transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Hubungi Panitia
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
