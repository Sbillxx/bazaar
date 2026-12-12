'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useAuthStore, TENANT_TOKEN_KEY } from '../../store/authStore';
import { useBoothStore, Booth } from '../../store/boothStore';
import { useSocket } from '../../hooks/useSocket';
import SearchFilterBar from '../../components/ui/SearchFilterBar';
import GlassModal from '../../components/ui/GlassModal';
import { Toaster, toast } from 'react-hot-toast';
import {
  Home,
  Map as MapIcon,
  Wallet,
  Store,
  User as UserIcon,
  Check,
  Lock,
  Clock,
  MapPin,
  MessageCircle,
  Eye,
  EyeOff,
  Edit3,
  AlertTriangle,
  LogOut,
  ShieldCheck,
  Camera,
} from 'lucide-react';
import { compressAvatarFile } from '../../lib/image-compress';
import {
  EVENT_DAYS,
  formatDateIndo,
  getEventDayDateStr,
  getTodayWibDateStr,
} from '../../lib/event-days';

const InteractiveCanvas = dynamic(
  () => import('../../components/canvas/InteractiveCanvas'),
  { ssr: false }
);
const MiniMap = dynamic(
  () => import('../../components/canvas/MiniMap'),
  { ssr: false }
);
const ZoomControls = dynamic(
  () => import('../../components/canvas/ZoomControls'),
  { ssr: false }
);

interface MyBooking {
  id: string;
  boothId: string;
  status: string;
  price: number;
  dpAmount: number;
  paidAmount: number;
  refundAmount: number;
  paymentMethod?: string | null;
  products?: string | null;
  notes?: string | null;
  createdAt: string;
  booth: {
    id: string;
    name: string;
    category: string;
    width: number;
    height: number;
    rotation: number;
    status: string;
  };
}

interface OmsetRow {
  dayIndex: number;
  dayLabel: string;
  updatedAt?: string;
}

type TenantView = 'home' | 'denah' | 'omset' | 'akun';

function fireConfetti() {
  if (typeof document === 'undefined') return;
  const cols = ['#FF7A59', '#10B981', '#FFD166', '#3B86D6', '#0B2B24'];
  for (let i = 0; i < 28; i++) {
    const d = document.createElement('i');
    d.className = 'fresh-confetti';
    d.style.left = `${8 + Math.random() * 84}vw`;
    d.style.background = cols[i % cols.length];
    d.style.setProperty('--dx', `${Math.random() * 180 - 90}px`);
    d.style.animationDuration = `${1.4 + Math.random() * 1.2}s`;
    d.style.animationDelay = `${Math.random() * 0.25}s`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3200);
  }
}

export default function TenantDashboardPage() {
  const router = useRouter();
  const { user, token, initialize, updateProfile, logout } = useAuthStore();
  const { fetchBooths, fetchLayout, setSelectedBoothId } = useBoothStore();

  useSocket();

  const [activeView, setActiveView] = useState<TenantView>('home');
  const [eventName, setEventName] = useState('Qini Nasional ke-164');
  const [eventStartDate, setEventStartDate] = useState<string>('');
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [checkin, setCheckin] = useState<{ checkedInAt: string } | null>(null);
  const [omsetInputs, setOmsetInputs] = useState<Record<number, string>>({
    1: '',
    2: '',
    3: '',
    4: '',
  });
  const [savedOmsetDays, setSavedOmsetDays] = useState<Record<number, OmsetRow>>({});
  const [savingDay, setSavingDay] = useState<number | null>(null);
  const [confirmOmset, setConfirmOmset] = useState<{
    dayIndex: number;
    dayName: string;
    dayLabel: string;
    amount: number;
  } | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  // Account settings state
  const [accName, setAccName] = useState('');
  const [accStandName, setAccStandName] = useState('');
  const [accPhone, setAccPhone] = useState('');
  const [accOrigin, setAccOrigin] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [fontScale, setFontScale] = useState<'16px' | '18.5px'>('16px');

  // Product edits per booking
  const [productEdits, setProductEdits] = useState<Record<string, string>>({});

  // Map modal state
  const [mapBooth, setMapBooth] = useState<Booth | null>(null);

  const loadTenantData = useCallback(async (authToken: string) => {
    try {
      const [bookingsRes, checkinRes, omsetRes] = await Promise.all([
        fetch('/api/bookings/my', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/checkins', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/omset', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);

      if (bookingsRes.ok) {
        const bData: MyBooking[] = await bookingsRes.json();
        setBookings(bData);
        const prodMap: Record<string, string> = {};
        bData.forEach((b) => {
          prodMap[b.id] = b.products || '';
        });
        setProductEdits(prodMap);
      }

      if (checkinRes.ok) {
        const cData = await checkinRes.json();
        setCheckin(cData.checkin || null);
      }

      if (omsetRes.ok) {
        const oData = await omsetRes.json();
        if (oData.event?.name) setEventName(oData.event.name);
        setEventStartDate(oData.event?.startDate || '');
        const savedMap: Record<number, OmsetRow> = {};
        (oData.omsets || []).forEach((row: OmsetRow) => {
          savedMap[row.dayIndex] = row;
        });
        setSavedOmsetDays(savedMap);
      }
    } catch (err) {
      console.error('Failed loading tenant dashboard data', err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await initialize();
      const state = useAuthStore.getState();
      if (!state.user || !state.token) {
        router.push('/login');
        return;
      }
      setAccName(state.user.name || '');
      setAccStandName(state.user.standName || '');
      setAccPhone(state.user.phone || '');
      setAccOrigin(state.user.origin || '');
      loadTenantData(state.token);
      fetchBooths();
      fetchLayout();
    };
    init();
  }, [initialize, router, loadTenantData, fetchBooths, fetchLayout]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#akun') {
      setActiveView('akun');
    }
  }, []);

  const handleFontSize = (size: '16px' | '18.5px') => {
    setFontScale(size);
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--fs', size);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const handleCheckIn = async () => {
    const authToken = token || localStorage.getItem(TENANT_TOKEN_KEY);
    if (!authToken) return;

    setCheckingIn(true);
    try {
      const res = await fetch('/api/checkins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal check-in');
      setCheckin(data.checkin);
      toast.success('Check-in berhasil');
      fireConfetti();
    } catch (err: any) {
      toast.error(err.message || 'Gagal melakukan check-in');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleConfirmSaveOmset = async () => {
    if (!confirmOmset) return;
    const authToken = token || localStorage.getItem(TENANT_TOKEN_KEY);
    if (!authToken) return;

    const { dayIndex, dayLabel, amount } = confirmOmset;
    setSavingDay(dayIndex);
    try {
      const res = await fetch('/api/omset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ dayIndex, dayLabel, amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan omset');
      if (data.omset) {
        setSavedOmsetDays((prev) => ({
          ...prev,
          [dayIndex]: data.omset,
        }));
        setOmsetInputs((prev) => ({
          ...prev,
          [dayIndex]: '',
        }));
      }
      setConfirmOmset(null);
      toast.success('Laporan tersimpan dan terkunci');
      fireConfetti();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan omset');
    } finally {
      setSavingDay(null);
    }
  };

  const handleSaveBookingProducts = async (bookingId: string, boothName: string) => {
    const authToken = token || localStorage.getItem(TENANT_TOKEN_KEY);
    if (!authToken) return;

    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ products: productEdits[bookingId] || '' }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan daftar produk');
      toast.success(`Produk ${boothName} tersimpan`);
      loadTenantData(authToken);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const ok = await updateProfile({
      name: accName,
      standName: accStandName,
      phone: accPhone,
      origin: accOrigin,
    });
    setSavingProfile(false);

    if (ok) {
      toast.success('Profil tersimpan');
    } else {
      toast.error(useAuthStore.getState().error || 'Gagal menyimpan profil');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      toast.error('Isi kata sandi saat ini dan kata sandi baru');
      return;
    }
    setSavingProfile(true);
    const ok = await updateProfile({
      name: accName,
      standName: accStandName,
      phone: accPhone,
      origin: accOrigin,
      currentPassword,
      newPassword,
    });
    setSavingProfile(false);

    if (ok) {
      toast.success('Kata sandi diubah');
      setCurrentPassword('');
      setNewPassword('');
    } else {
      toast.error(useAuthStore.getState().error || 'Gagal mengubah kata sandi');
    }
  };

  const todayWib = getTodayWibDateStr();

  const dayStates = useMemo(() => {
    const shortNames = ['Kamis', "Jum'at", 'Sabtu', 'Minggu'];
    return EVENT_DAYS.map((d, idx) => {
      const saved = savedOmsetDays[d.dayIndex];
      const dateStr = getEventDayDateStr(eventStartDate, d.dayIndex);
      const isDateReached = !dateStr || todayWib >= dateStr;
      const state: 'done' | 'open' | 'future' = saved
        ? 'done'
        : isDateReached
          ? 'open'
          : 'future';
      return {
        ...d,
        shortName: shortNames[idx] || d.dayLabel,
        shortDay: `Hari ${d.dayIndex}`,
        dateStr,
        dateLabel: dateStr ? formatDateIndo(dateStr) : 'Sesuai jadwal',
        state,
        savedAt: saved?.updatedAt || null,
      };
    });
  }, [savedOmsetDays, eventStartDate, todayWib]);

  const doneCount = useMemo(
    () => dayStates.filter((d) => d.state === 'done').length,
    [dayStates]
  );

  const openDay = dayStates.find((d) => d.state === 'open') || null;
  const hasEligibleStand = bookings.some((b) =>
    ['dp', 'lunas', 'confirmed'].includes(b.status)
  );
  const isCheckedIn = hasEligibleStand && Boolean(checkin);

  const totalSewaStand = useMemo(
    () => bookings.reduce((s, b) => s + Number(b.price || 0), 0),
    [bookings]
  );
  const totalDibayarStand = useMemo(
    () => bookings.reduce((s, b) => s + Number(b.paidAmount || 0), 0),
    [bookings]
  );
  const totalSisaStand = Math.max(0, totalSewaStand - totalDibayarStand);

  const formatIDR = (val: number) =>
    'Rp ' + Math.round(val).toLocaleString('id-ID');

  const greetingText = (() => {
    const h = new Date().getHours();
    if (h < 11) return 'Selamat pagi';
    if (h < 15) return 'Selamat siang';
    if (h < 18) return 'Selamat sore';
    return 'Selamat malam';
  })();

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F4F6F3] flex items-center justify-center text-[#66746E] font-bold text-sm">
        Memuat Portal Tenant...
      </div>
    );
  }

  const displayStand = user.standName || user.name;
  const avatarInitial = displayStand.charAt(0).toUpperCase();
  const standCodesLabel =
    bookings.length > 0
      ? `Stand ${bookings.map((b) => b.booth.name).join(' & ')}`
      : 'Belum ada stand';

  const telegramUsername = process.env.NEXT_PUBLIC_ADMIN_TELEGRAM || 'panitia_qini';
  const telegramHelpUrl = `https://t.me/${telegramUsername}?text=${encodeURIComponent(
    `Assalamualaikum Panitia, saya ${displayStand} (@${user.username}) butuh bantuan.`
  )}`;

  const navItems: { id: TenantView; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Beranda', mobileLabel: 'Beranda', icon: <Home className="h-5 w-5" /> },
    { id: 'denah', label: 'Denah Bazar', mobileLabel: 'Denah', icon: <MapIcon className="h-5 w-5" /> },
    { id: 'omset', label: 'Omset Harian', mobileLabel: 'Omset', icon: <Wallet className="h-5 w-5" /> },
    { id: 'akun', label: 'Akun', mobileLabel: 'Akun', icon: <UserIcon className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F3] text-[#0E1F1A] lg:grid lg:grid-cols-[272px_1fr]">
      <Toaster position="top-center" />

      {/* Desktop Sidebar (4 tabs) */}
      <aside className="hidden lg:flex flex-col sticky top-0 h-screen px-5 py-6 bg-[#0B2B24] text-white">
        <div className="flex items-center gap-2.5 font-extrabold text-lg mb-7">
          <div
            className="w-10 h-10 rounded-[13px] grid place-items-center text-[#04281e]"
            style={{ background: 'linear-gradient(135deg, #10B981, #34E0A5)' }}
          >
            <Store className="h-5 w-5" />
          </div>
          <span>BazaarSpace</span>
        </div>

        <nav className="grid gap-1.5">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex items-center gap-3 min-h-[52px] px-4 rounded-2xl font-bold text-sm text-left transition-colors cursor-pointer ${active
                  ? 'bg-white text-[#0B2B24]'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex items-center gap-3 bg-white/10 p-3 rounded-[18px]">
          <div
            className="w-11 h-11 rounded-2xl grid place-items-center font-extrabold text-white shrink-0 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #FF7A59, #FFB36B)' }}
          >
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              avatarInitial
            )}
          </div>
          <div className="min-w-0 flex-1">
            <b className="block text-sm font-bold truncate">{displayStand}</b>
            <small className="block text-xs text-white/70 truncate">
              @{user.username} &middot; Tenant
            </small>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar"
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 grid place-items-center text-white cursor-pointer shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="max-w-[720px] lg:max-w-none mx-auto w-full px-4 lg:px-10 pb-28 lg:pb-16">
        {/* Top Bar */}
        <header className="flex items-center justify-between pt-4 pb-3.5 lg:pt-7 lg:pb-5">
          <div className="flex items-center gap-3">
            <div
              className="lg:hidden w-11 h-11 rounded-2xl grid place-items-center font-extrabold text-white text-base shrink-0 overflow-hidden"
              style={{ background: 'linear-gradient(135deg, #FF7A59, #FFB36B)' }}
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                avatarInitial
              )}
            </div>
            <div>
              <small className="block text-xs font-semibold text-[#66746E]">{greetingText}</small>
              <b className="text-base sm:text-lg font-extrabold text-[#0E1F1A]">
                Hai, {user.name} 👋
              </b>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar"
            className="lg:hidden w-11 h-11 rounded-[14px] border border-[#E3E8E4] bg-white grid place-items-center text-[#0E1F1A] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        {/* Temp password alert */}
        {user.isTempPassword && (
          <div className="mb-4 rounded-[20px] bg-[#FFEDE7] border border-[#FFD3C6] p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FF7A59] text-white grid place-items-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="flex-1 text-xs font-semibold text-[#A63A1B]">
              Kata sandi Anda masih sementara dari Panitia. Segera ganti di tab{' '}
              <button
                type="button"
                onClick={() => setActiveView('akun')}
                className="underline font-extrabold cursor-pointer"
              >
                Akun
              </button>
              .
            </div>
          </div>
        )}

        {/* Missing PP alert */}
        {!user.avatarUrl && (
          <div className="mb-4 rounded-[20px] bg-[#E3F1FF] border border-[#BFDBFE] p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#2563EB] text-white grid place-items-center shrink-0">
              <Camera className="h-5 w-5" />
            </div>
            <div className="flex-1 text-xs font-semibold text-[#1E3A8A]">
              Foto profil (PP) belum dipasang. Pasang foto agar panitia mudah mengenali Anda di tab{' '}
              <button
                type="button"
                onClick={() => setActiveView('akun')}
                className="underline font-extrabold cursor-pointer"
              >
                Akun
              </button>
              .
            </div>
          </div>
        )}

        {/* ============ VIEW 1: BERANDA ============ */}
        {activeView === 'home' && (
          <section className="animate-fresh-in grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* Next Action Card */}
            {openDay ? (
              <div className="fresh-card p-4 flex items-center gap-3.5 bg-[#FFEDE7]! border-[#FFD3C6]!">
                <div className="w-11 h-11 rounded-2xl bg-[#FF7A59] text-white grid place-items-center shrink-0">
                  <Wallet className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <b className="block text-sm font-extrabold text-[#0E1F1A]">
                    Isi omset hari {openDay.shortName}
                  </b>
                  <span className="text-xs font-medium text-[#A63A1B]">
                    Cuma butuh satu angka, langsung terkunci.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('omset')}
                  className="min-h-[46px] px-5 rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white font-bold text-sm cursor-pointer shrink-0"
                >
                  Isi
                </button>
              </div>
            ) : (
              <div className="fresh-card p-4 flex items-center gap-3.5 bg-[#DDF6EA]! border-[#BDEBD6]!">
                <div className="w-11 h-11 rounded-2xl bg-[#10B981] text-white grid place-items-center shrink-0">
                  <Check className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <b className="block text-sm font-extrabold text-[#0E1F1A]">
                    Semua beres hari ini
                  </b>
                  <span className="text-xs font-medium text-[#0A6B49]">
                    Laporan harian sudah tercatat. Makasih!
                  </span>
                </div>
              </div>
            )}

            {/* Check-in Card */}
            <div className="fresh-card p-4 flex items-center gap-3.5">
              <div
                className={`w-11 h-11 rounded-2xl grid place-items-center shrink-0 ${isCheckedIn
                  ? 'bg-[#DDF6EA] text-[#0A6B49]'
                  : !hasEligibleStand
                    ? 'bg-[#EFEDE6] text-[#5b5a52]'
                    : 'bg-[#E3F1FF] text-[#14548F]'
                  }`}
              >
                {isCheckedIn ? (
                  <Check className="h-5 w-5" />
                ) : !hasEligibleStand ? (
                  <Lock className="h-5 w-5" />
                ) : (
                  <MapPin className="h-5 w-5" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <b className="block text-sm font-extrabold text-[#0E1F1A]">
                  {isCheckedIn
                    ? 'Sudah check-in'
                    : !hasEligibleStand
                      ? 'Check-in terkunci'
                      : 'Sudah sampai di bazar?'}
                </b>
                <p className="text-xs text-[#66746E] mt-0.5">
                  {isCheckedIn && checkin
                    ? new Date(checkin.checkedInAt).toLocaleString('id-ID', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                    : !hasEligibleStand
                      ? 'Minimal 1 stand berstatus Sudah DP atau Lunas untuk check-in.'
                      : 'Check-in biar panitia tahu Anda hadir.'}
                </p>
              </div>

              {isCheckedIn ? (
                <span className="fresh-pill fresh-pill-ok shrink-0">
                  <Check className="h-3.5 w-3.5" />
                  Hadir
                </span>
              ) : hasEligibleStand ? (
                <button
                  type="button"
                  disabled={checkingIn}
                  onClick={handleCheckIn}
                  className="min-h-[46px] px-5 rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] font-bold text-sm cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {checkingIn ? '...' : 'Check-in'}
                </button>
              ) : (
                <span className="fresh-pill fresh-pill-lock shrink-0">
                  <Lock className="h-3.5 w-3.5" />
                  Belum DP
                </span>
              )}
            </div>

            {/* Stand / Tenda Saya (Full Booth Cards directly inside Beranda) */}
            <div className="lg:col-span-2 grid gap-3 mt-1">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#0E1F1A]">
                  Stand Saya ({bookings.length})
                </h2>
                <p className="text-xs text-[#66746E]">
                  Catat produk yang dijual di tiap stand untuk laporan panitia.
                </p>
              </div>

              {bookings.length === 0 ? (
                <div className="fresh-card p-8 text-center">
                  <p className="text-sm font-semibold text-[#66746E]">
                    Anda belum memiliki stand/tenda yang terdaftar. Hubungi Panitia untuk penentuan
                    tenda Anda atau pantau ketersediaan di Denah Bazar.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveView('denah')}
                    className="mt-4 min-h-[46px] px-5 rounded-2xl bg-[#0B2B24] text-white text-sm font-bold cursor-pointer"
                  >
                    Lihat Denah Bazar
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {bookings.map((b, idx) => {
                    const paid = Number(b.paidAmount || 0);
                    const remaining = Math.max(0, b.price - paid);
                    const pct = b.price > 0 ? Math.min(100, Math.round((paid / b.price) * 100)) : 0;
                    const isLunas = b.status === 'lunas' || b.status === 'confirmed';
                    const isDp = b.status === 'dp';

                    return (
                      <article key={b.id} className="fresh-card p-4.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-14 h-14 rounded-[18px] grid place-items-center font-extrabold text-xl text-white shrink-0"
                              style={{
                                background:
                                  idx % 2 === 1
                                    ? 'linear-gradient(135deg, #FF7A59, #FF9A5C)'
                                    : '#0B2B24',
                              }}
                            >
                              {b.booth.name}
                            </div>
                            <div>
                              <b className="text-sm font-extrabold text-[#0E1F1A]">
                                {b.booth.category}
                              </b>
                              <div className="text-xs text-[#66746E]">
                                {b.paymentMethod
                                  ? `Bayar via ${b.paymentMethod === 'Cash' ? 'Cash' : 'Transfer'}`
                                  : 'Menunggu pembayaran'}
                              </div>
                            </div>
                          </div>

                          {isLunas ? (
                            <span className="fresh-pill fresh-pill-ok">
                              <Check className="h-3.5 w-3.5" />
                              Lunas
                            </span>
                          ) : isDp ? (
                            <span className="fresh-pill fresh-pill-dp">Sudah DP</span>
                          ) : (
                            <span className="fresh-pill fresh-pill-pend">Pending</span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 my-3.5">
                          <div className="bg-[#F6F8F6] rounded-[14px] p-2.5 px-3">
                            <small className="block text-[11px] font-semibold text-[#66746E]">
                              Harga sewa
                            </small>
                            <b className="text-sm font-extrabold text-[#0E1F1A]">
                              {formatIDR(b.price)}
                            </b>
                          </div>
                          <div className="bg-[#F6F8F6] rounded-[14px] p-2.5 px-3">
                            <small className="block text-[11px] font-semibold text-[#66746E]">
                              Sisa tagihan
                            </small>
                            <b
                              className={`text-sm font-extrabold ${remaining > 0 ? 'text-[#A63A1B]' : 'text-[#0E1F1A]'
                                }`}
                            >
                              {formatIDR(remaining)}
                            </b>
                          </div>
                        </div>

                        <div className="h-2.5 rounded-full bg-[#E9EEEA] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: 'linear-gradient(90deg, #10B981, #34E0A5)',
                            }}
                          />
                        </div>

                        <label className="block font-bold text-xs text-[#2A3B35] mt-4 mb-1.5">
                          Produk yang dijual
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Contoh: es teh, minuman botol"
                            value={productEdits[b.id] ?? ''}
                            onChange={(e) =>
                              setProductEdits((prev) => ({ ...prev, [b.id]: e.target.value }))
                            }
                            className="fresh-field min-h-[48px] flex-1"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveBookingProducts(b.id, b.booth.name)}
                            className="min-h-[48px] px-4 rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white font-bold text-xs sm:text-sm cursor-pointer shrink-0"
                          >
                            Simpan
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ============ VIEW 2: DENAH BAZAR ============ */}
        {activeView === 'denah' && (
          <section className="animate-fresh-in">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">Denah Bazar</h1>
            <p className="text-sm text-[#66746E] mb-3.5">
              Pantau stand secara live. Mau pesan? Ketuk stand yang kosong, lalu hubungi panitia.
            </p>
            <SearchFilterBar />
            <div className="relative">
              <InteractiveCanvas
                onBoothSelect={(booth) => setMapBooth(booth)}
                currentUserId={user.id}
              />
              <MiniMap />
              <ZoomControls />
            </div>
            <p className="text-center text-xs font-semibold text-[#66746E] mt-3">
              Stand milik Anda ditandai warna coral (ANDA).
            </p>
          </section>
        )}

        {/* ============ VIEW 3: OMSET HARIAN (Locked & Hidden Amount After Save) ============ */}
        {activeView === 'omset' && (
          <section className="animate-fresh-in">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">Omset Harian</h1>
            <p className="text-sm text-[#66746E] mb-4">
              Isi penjualan tiap hari. Setelah disimpan, data langsung{' '}
              <b className="text-[#0E1F1A]">terkunci &amp; dirahasiakan</b> (tidak bisa dilihat atau
              diubah kembali).
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {dayStates.map((d) => {
                const rawVal = omsetInputs[d.dayIndex] || '';
                const formattedInput = rawVal
                  ? Number(rawVal.replace(/\D/g, '')).toLocaleString('id-ID')
                  : '';

                return (
                  <article
                    key={d.dayIndex}
                    className={`rounded-[22px] p-4.5 grid grid-cols-[auto_1fr] gap-3.5 ${d.state === 'open'
                      ? 'bg-white border-[1.5px] border-[#FF7A59] shadow-[0_8px_30px_rgba(255,122,89,0.18)]'
                      : d.state === 'future'
                        ? 'bg-[#FAFAF7] border border-dashed border-[#D5D8CF]'
                        : 'fresh-card bg-[#F7FBF9]!'
                      }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-2xl grid place-items-center shrink-0 ${d.state === 'done'
                        ? 'bg-[#DDF6EA] text-[#0A6B49]'
                        : d.state === 'open'
                          ? 'bg-[#FF7A59] text-white'
                          : 'bg-[#EFEDE6] text-[#5b5a52]'
                        }`}
                    >
                      {d.state === 'done' ? (
                        <ShieldCheck className="h-5 w-5" />
                      ) : d.state === 'open' ? (
                        <Edit3 className="h-5 w-5" />
                      ) : (
                        <Clock className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-extrabold text-[#0E1F1A]">{d.shortName}</h3>
                          <div className="text-xs text-[#66746E]">
                            {d.shortDay} &middot; {d.dateLabel}
                          </div>
                        </div>

                        {d.state === 'done' ? (
                          <span className="fresh-pill fresh-pill-ok">
                            <Lock className="h-3 w-3" />
                            Terkunci
                          </span>
                        ) : d.state === 'open' ? (
                          <span className="fresh-pill fresh-pill-wait">Isi sekarang</span>
                        ) : (
                          <span className="fresh-pill fresh-pill-lock">
                            <Clock className="h-3 w-3" />
                            Belum waktunya
                          </span>
                        )}
                      </div>

                      {d.state === 'done' && (
                        <div className="mt-2.5 rounded-xl bg-[#DDF6EA]/60 border border-[#BDEBD6] px-3 py-2.5 flex items-center gap-2 text-xs font-bold text-[#0A6B49]">
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                          <span>Sudah dilaporkan &amp; terkunci (nominal dirahasiakan).</span>
                        </div>
                      )}

                      {d.state === 'future' && (
                        <div className="text-xs text-[#66746E] mt-2">
                          Terbuka pada {d.shortName}, {d.dateLabel}
                        </div>
                      )}

                      {d.state === 'open' && (
                        <div className="grid gap-3 mt-3">
                          <div>
                            <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                              Penjualan hari ini
                            </label>
                            <div className="relative">
                              <span className="pointer-events-none select-none absolute left-4 top-1/2 -translate-y-1/2 font-extrabold text-[#66746E]">
                                Rp
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                autoComplete="off"
                                value={formattedInput}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, '');
                                  setOmsetInputs((prev) => ({
                                    ...prev,
                                    [d.dayIndex]: digits,
                                  }));
                                }}
                                className="fresh-field min-h-[52px] pl-12 font-bold text-lg"
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const digits = (omsetInputs[d.dayIndex] || '').replace(/\D/g, '');
                              if (!digits) {
                                toast.error('Isi angkanya dulu ya');
                                return;
                              }
                              setConfirmOmset({
                                dayIndex: d.dayIndex,
                                dayName: d.shortName,
                                dayLabel: d.dayLabel,
                                amount: Number(digits),
                              });
                            }}
                            className="w-full min-h-[50px] rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] font-bold text-sm cursor-pointer transition-colors"
                          >
                            Simpan
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* ============ VIEW 4: AKUN ============ */}
        {activeView === 'akun' && (
          <section className="animate-fresh-in">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">Akun</h1>
            <p className="text-sm text-[#66746E] mb-4">Data diri, kata sandi, dan tampilan.</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
              {/* Profil Form */}
              <form onSubmit={handleSaveProfile} className="fresh-card p-4.5 grid gap-3.5">
                <b className="text-sm font-extrabold text-[#0E1F1A]">Profil</b>

                {/* Avatar Upload */}
                <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F4F6F3] border border-[#E3E8E4]">
                  <div
                    className="w-14 h-14 rounded-2xl grid place-items-center font-extrabold text-white text-lg shrink-0 overflow-hidden"
                    style={{ background: 'linear-gradient(135deg, #FF7A59, #FFB36B)' }}
                  >
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      avatarInitial
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-extrabold text-[#0E1F1A]">Foto Profil (PP)</div>
                    <div className="text-[11px] text-[#66746E] mb-2">
                      Supaya panitia mudah mengenali pemilik stand.
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-xs font-bold cursor-pointer">
                        <Camera className="h-3.5 w-3.5" />
                        {user.avatarUrl ? 'Ganti PP' : 'Upload PP'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const compressed = await compressAvatarFile(file);
                              const ok = await updateProfile({ avatarUrl: compressed });
                              if (ok) toast.success('Foto profil berhasil diperbarui!');
                              else toast.error('Gagal menyimpan foto profil');
                            } catch (err: any) {
                              toast.error(err?.message || 'Gagal memproses gambar');
                            }
                          }}
                        />
                      </label>
                      {user.avatarUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await updateProfile({ avatarUrl: null });
                            if (ok) toast.success('Foto profil dihapus');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#E3E8E4] text-xs font-bold text-[#66746E] hover:text-[#A63A1B] cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                    Nama pemilik
                  </label>
                  <input
                    type="text"
                    required
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    className="fresh-field min-h-[50px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                    Nama stand / usaha
                  </label>
                  <input
                    type="text"
                    value={accStandName}
                    onChange={(e) => setAccStandName(e.target.value)}
                    className="fresh-field min-h-[50px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="text"
                    inputMode="tel"
                    value={accPhone}
                    onChange={(e) => setAccPhone(e.target.value)}
                    className="fresh-field min-h-[50px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                    Asal / keterangan
                  </label>
                  <input
                    type="text"
                    value={accOrigin}
                    onChange={(e) => setAccOrigin(e.target.value)}
                    className="fresh-field min-h-[50px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full min-h-[50px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
                >
                  {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
                </button>
              </form>

              <div className="grid gap-3.5">
                {/* Change Password Form */}
                <form onSubmit={handleChangePassword} className="fresh-card p-4.5 grid gap-3.5">
                  <b className="text-sm font-extrabold text-[#0E1F1A]">Ganti kata sandi</b>
                  <div>
                    <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                      Kata sandi saat ini
                    </label>
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="fresh-field min-h-[50px]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-xs text-[#2A3B35] mb-1.5">
                      Kata sandi baru
                    </label>
                    <div className="flex gap-2">
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="fresh-field min-h-[50px] flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        aria-label="Lihat kata sandi"
                        className="min-h-[50px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] text-[#0E1F1A] cursor-pointer"
                      >
                        {showNewPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full min-h-[50px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
                  >
                    Ubah Kata Sandi
                  </button>
                </form>

                {/* Text Size Switcher */}
                <div className="fresh-card p-4.5 grid gap-3">
                  <b className="text-sm font-extrabold text-[#0E1F1A]">Ukuran tulisan</b>
                  <div className="grid grid-cols-2 bg-[#EDF1EE] rounded-[14px] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => handleFontSize('16px')}
                      className={`min-h-[44px] rounded-[11px] font-bold text-sm cursor-pointer transition-all ${fontScale === '16px'
                        ? 'bg-white text-[#0E1F1A] shadow-xs'
                        : 'text-[#66746E]'
                        }`}
                    >
                      Normal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFontSize('18.5px')}
                      className={`min-h-[44px] rounded-[11px] font-bold text-sm cursor-pointer transition-all ${fontScale === '18.5px'
                        ? 'bg-white text-[#0E1F1A] shadow-xs'
                        : 'text-[#66746E]'
                        }`}
                    >
                      Besar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Mobile Floating Bottom Nav (4 items) */}
      <nav
        aria-label="Menu utama"
        className="lg:hidden fixed left-3 right-3 bottom-3 z-40 bg-white/92 backdrop-blur-md border border-[#E3E8E4] rounded-[26px] shadow-[0_12px_40px_rgba(14,31,26,0.16)] grid grid-cols-4 p-1.5 max-w-[560px] mx-auto"
      >
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-[20px] font-bold text-[11px] min-h-[54px] cursor-pointer transition-colors ${active ? 'bg-[#0B2B24] text-white' : 'text-[#66746E]'
                }`}
            >
              {item.icon}
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating Help Pill */}
      <a
        href={telegramHelpUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed right-4 bottom-24 lg:bottom-6 z-30 flex items-center gap-2 bg-white border border-[#E3E8E4] shadow-[0_10px_30px_rgba(14,31,26,0.18)] px-4 min-h-[46px] rounded-full font-bold text-xs sm:text-sm text-[#0E1F1A] hover:bg-[#F4F6F3]"
      >
        <MessageCircle className="h-4 w-4 text-[#0B8F63]" />
        <span>Bantuan</span>
      </a>

      {/* Omset Lock Confirm Modal */}
      <GlassModal isOpen={!!confirmOmset} onClose={() => setConfirmOmset(null)}>
        {confirmOmset && (
          <div className="flex flex-col gap-3">
            <h3 className="text-xl font-extrabold text-[#0E1F1A]">
              Simpan omset hari {confirmOmset.dayName}?
            </h3>
            <div className="text-3xl font-extrabold tracking-tight text-[#0B8F63] tabular-nums">
              {formatIDR(confirmOmset.amount)}
            </div>
            <div className="flex items-start gap-2.5 bg-[#FFEDE7] text-[#A63A1B] p-3.5 rounded-[14px] text-xs font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Setelah disimpan, angka ini langsung terkunci, dirahasiakan, dan tidak bisa dilihat
                atau diubah lagi.
              </span>
            </div>
            <div className="grid gap-2.5 mt-2">
              <button
                type="button"
                disabled={savingDay !== null}
                onClick={handleConfirmSaveOmset}
                className="w-full min-h-[50px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {savingDay !== null ? 'Menyimpan...' : 'Ya, sudah benar'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOmset(null)}
                className="w-full min-h-[50px] rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] text-[#0E1F1A] font-bold text-sm cursor-pointer"
              >
                Cek lagi
              </button>
            </div>
          </div>
        )}
      </GlassModal>

      {/* Map Booth Detail Modal inside Dashboard Denah tab */}
      <GlassModal
        isOpen={!!mapBooth}
        onClose={() => {
          setSelectedBoothId(null);
          setMapBooth(null);
        }}
      >
        {mapBooth && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-[#F4F6F3] border border-[#E3E8E4] grid place-items-center font-extrabold text-lg text-[#0E1F1A]">
                  {mapBooth.name}
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#0E1F1A]">
                    {mapBooth.assetType === 'table' ? 'Meja' : 'Tenda'} {mapBooth.name}
                  </h3>
                  <div className="text-xs text-[#66746E] font-medium">{mapBooth.category}</div>
                </div>
              </div>
              <span className="fresh-pill fresh-pill-lock uppercase">{mapBooth.status}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                <small className="block text-[11px] font-bold text-[#66746E]">Harga sewa</small>
                <b className="text-sm font-extrabold text-[#0E1F1A]">
                  {formatIDR(mapBooth.price)}
                </b>
              </div>
              <div className="bg-[#F6F8F6] rounded-[14px] p-3">
                <small className="block text-[11px] font-bold text-[#66746E]">Penyewa</small>
                <b className="text-sm font-extrabold text-[#0E1F1A] truncate block">
                  {mapBooth.ownerName || '—'}
                </b>
              </div>
            </div>

            {mapBooth.ownerId === user.id ? (
              <button
                type="button"
                onClick={() => {
                  setMapBooth(null);
                  setActiveView('home');
                }}
                className="w-full min-h-[48px] rounded-2xl bg-[#0B2B24] text-white font-bold text-sm cursor-pointer"
              >
                Kelola stand saya
              </button>
            ) : mapBooth.status === 'available' && mapBooth.assetType !== 'table' ? (
              <a
                href={`https://t.me/${telegramUsername}?text=${encodeURIComponent(
                  `Assalamualaikum Panitia, saya ${displayStand} berminat memilih tenda ${mapBooth.name}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] rounded-2xl bg-[#10B981] text-[#04281e] font-bold text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="h-4 w-4" />
                Hubungi Panitia untuk Tenda {mapBooth.name}
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => {
                setSelectedBoothId(null);
                setMapBooth(null);
              }}
              className="w-full min-h-[46px] rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] font-bold text-sm text-[#0E1F1A] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}
      </GlassModal>
    </div>
  );
}
