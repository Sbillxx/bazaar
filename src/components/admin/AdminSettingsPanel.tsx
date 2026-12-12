'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { Camera, Calendar, CheckCircle2, KeyRound, User as UserIcon, Layers } from 'lucide-react';
import { useAdminAuthStore } from '../../store/authStore';
import { compressAvatarFile } from '../../lib/image-compress';

interface AdminSettingsPanelProps {
  token: string;
  onEditionChanged?: () => void;
}

const PRESET_EDITIONS = Array.from({ length: 11 }, (_, i) => 164 + i); // 164 .. 174

export default function AdminSettingsPanel({ token, onEditionChanged }: AdminSettingsPanelProps) {
  const { user, initialize } = useAdminAuthStore();

  // Admin profile form
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Admin password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Editions state
  const [events, setEvents] = useState<any[]>([]);
  const [activeEventId, setActiveEventId] = useState('');
  const [selectedSwitchId, setSelectedSwitchId] = useState('');
  const [switchingEdition, setSwitchingEdition] = useState(false);

  // Create new edition (164..174 dropdown + custom numeric input)
  const [editionChoice, setEditionChoice] = useState<string>('165');
  const [customEditionNum, setCustomEditionNum] = useState<string>('');
  const [creatingEdition, setCreatingEdition] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setUsername(user.username || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const fetchEvents = useCallback(async () => {
    try {
      const res = await fetch('/api/events');
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data.events) ? data.events : [];
      setEvents(list);
      const activeId = data.activeEvent?.id || list[0]?.id || '';
      setActiveEventId(activeId);
      setSelectedSwitchId(activeId);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || savingProfile) return;

    setSavingProfile(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim(),
          phone: phone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil admin');
      toast.success('Profil & akun admin diperbarui!');
      await initialize();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan profil');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    if (!token) return;
    try {
      const compressed = await compressAvatarFile(file);
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatarUrl: compressed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal upload foto profil');
      toast.success('Foto profil admin diperbarui!');
      await initialize();
    } catch (err: any) {
      toast.error(err.message || 'Gagal memproses foto profil');
    }
  };

  const handleRemoveAvatar = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatarUrl: null }),
      });
      if (!res.ok) throw new Error('Gagal menghapus foto profil');
      toast.success('Foto profil dihapus');
      await initialize();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || savingPassword) return;
    if (!newPassword || newPassword.length < 4) {
      toast.error('Password baru minimal 4 karakter');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi password baru tidak cocok');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: currentPassword || undefined,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengganti password');
      toast.success('Password admin berhasil diganti!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await initialize();
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengganti password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSwitchEdition = async () => {
    if (!token || !selectedSwitchId || switchingEdition) return;
    setSwitchingEdition(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ activateId: selectedSwitchId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengganti sesi edisi');
      toast.success(`Sesi aktif beralih ke "${data.activeEvent?.name}"`);
      await fetchEvents();
      onEditionChanged?.();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSwitchingEdition(false);
    }
  };

  const handleCreateEdition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || creatingEdition) return;

    const numStr = editionChoice === 'custom' ? customEditionNum.trim() : editionChoice;
    const parsedNum = parseInt(numStr, 10);
    if (!numStr || isNaN(parsedNum) || parsedNum <= 0) {
      toast.error('Masukkan nomor edisi Qini Nasional yang valid (angka)');
      return;
    }

    const editionName = `Qini Nasional ke-${parsedNum}`;
    const alreadyExists = events.find(
      (ev) => ev.name.toLowerCase() === editionName.toLowerCase()
    );
    if (alreadyExists) {
      toast.error(`"${editionName}" sudah ada. Silakan pilih di menu Sesi Aktif di atas.`);
      return;
    }

    setCreatingEdition(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: editionName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat edisi baru');
      toast.success(`"${editionName}" dibuat & diaktifkan!`);
      setCustomEditionNum('');
      await fetchEvents();
      onEditionChanged?.();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCreatingEdition(false);
    }
  };

  const avatarInitial = (user?.name || user?.username || 'A').charAt(0).toUpperCase();
  const activeEventObj = events.find((e) => e.id === activeEventId);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">Setting Admin</h1>
        <p className="text-xs sm:text-sm text-[#66746E] mt-0.5">
          Kelola akun admin, foto profil, password, dan sesi edisi Qini Nasional.
        </p>
      </div>

      {/* Section 1: Profil & Password Admin */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <form onSubmit={handleSaveProfile} className="fresh-card p-4.5 grid gap-3.5">
          <div className="flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-[#0B2B24]" />
            <h3 className="text-base font-extrabold text-[#0E1F1A]">Profil &amp; Akun Admin</h3>
          </div>

          {/* Avatar Upload */}
          <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F4F6F3] border border-[#E3E8E4]">
            <div
              className="w-14 h-14 rounded-2xl grid place-items-center font-extrabold text-white text-lg shrink-0 overflow-hidden"
              style={{ background: 'linear-gradient(135deg, #10B981, #0B8F63)' }}
            >
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                avatarInitial
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-extrabold text-[#0E1F1A]">Foto Profil (PP)</div>
              <div className="text-[11px] text-[#66746E] mb-2">
                Tampil di panel admin untuk identifikasi akun.
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-xs font-bold cursor-pointer">
                  <Camera className="h-3.5 w-3.5" />
                  {user?.avatarUrl ? 'Ganti PP' : 'Upload PP'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) handleAvatarUpload(f);
                    }}
                  />
                </label>
                {user?.avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#E3E8E4] text-xs font-bold text-[#66746E] hover:text-[#A63A1B] cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1">Nama Tampilan</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="fresh-field"
            />
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1">Username Admin</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="fresh-field"
            />
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1">
              No. HP / WhatsApp
            </label>
            <input
              type="text"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="fresh-field"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full min-h-[46px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil Admin'}
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="fresh-card p-4.5 grid gap-3.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#0B2B24]" />
            <h3 className="text-base font-extrabold text-[#0E1F1A]">Ganti Password Admin</h3>
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1">
              Password Saat Ini
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan password lama"
              className="fresh-field"
            />
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1">Password Baru</label>
            <input
              type="password"
              required
              minLength={4}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 4 karakter"
              className="fresh-field"
            />
          </div>

          <div>
            <label className="block font-bold text-xs text-[#2A3B35] mb-1">
              Konfirmasi Password Baru
            </label>
            <input
              type="password"
              required
              minLength={4}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className="fresh-field"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full min-h-[46px] rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {savingPassword ? 'Menyimpan...' : 'Perbarui Password'}
          </button>
        </form>
      </div>

      {/* Section 2: Manajemen Sesi & Edisi Qini Nasional */}
      <div className="fresh-card p-4.5 grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8E4] pb-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#0B2B24]" />
            <div>
              <h3 className="text-base font-extrabold text-[#0E1F1A]">
                Sesi &amp; Edisi Qini Nasional
              </h3>
              <p className="text-xs text-[#66746E]">
                Denah tenda, booking, dan omset/LPJ otomatis memuat data sesuai sesi edisi yang
                dipilih.
              </p>
            </div>
          </div>
          {activeEventObj && (
            <span className="fresh-pill fresh-pill-ok">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Sesi Aktif: {activeEventObj.name}
            </span>
          )}
        </div>

        {/* Switch Existing Edition */}
        <div className="grid gap-2">
          <label className="font-bold text-xs text-[#2A3B35]">
            Pilih / Muat Sesi Edisi Tersedia
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={selectedSwitchId}
              onChange={(e) => setSelectedSwitchId(e.target.value)}
              className="fresh-field flex-1 font-bold"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} {ev.isActive ? ' (Sedang Aktif)' : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={switchingEdition || !selectedSwitchId || selectedSwitchId === activeEventId}
              onClick={handleSwitchEdition}
              className="min-h-[46px] px-5 rounded-2xl bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] text-[#1E40AF] text-sm font-bold cursor-pointer disabled:opacity-45 shrink-0"
            >
              {switchingEdition ? 'Memuat...' : 'Muat Sesi Edisi'}
            </button>
          </div>
        </div>

        {/* Create New Edition (164..174 + Custom Number) */}
        <form onSubmit={handleCreateEdition} className="grid gap-2 pt-2 border-t border-[#E3E8E4]">
          <label className="font-bold text-xs text-[#2A3B35] flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#0B8F63]" />
            Buat Edisi Qini Nasional Baru (164 – 174 atau Custom Angka)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={editionChoice}
              onChange={(e) => setEditionChoice(e.target.value)}
              className="fresh-field flex-1 font-bold"
            >
              {PRESET_EDITIONS.map((num) => {
                const label = `Qini Nasional ke-${num}`;
                const exists = events.some((ev) => ev.name.toLowerCase() === label.toLowerCase());
                return (
                  <option key={num} value={String(num)}>
                    {label} {exists ? '(Sudah Ada)' : ''}
                  </option>
                );
              })}
              <option value="custom">Custom — Input Angka Edisi (175+)</option>
            </select>

            {editionChoice === 'custom' && (
              <input
                type="number"
                min={1}
                step={1}
                required
                placeholder="Contoh: 175"
                value={customEditionNum}
                onChange={(e) => setCustomEditionNum(e.target.value.replace(/\D/g, ''))}
                className="fresh-field sm:w-44 font-bold"
              />
            )}

            <button
              type="submit"
              disabled={creatingEdition}
              className="min-h-[46px] px-5 rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-sm font-bold cursor-pointer disabled:opacity-50 shrink-0"
            >
              {creatingEdition ? 'Membuat...' : 'Buat & Aktifkan Edisi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
