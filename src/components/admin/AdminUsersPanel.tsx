'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { Copy, RefreshCw, Trash2, CheckCircle2, Search } from 'lucide-react';

interface AdminUserItem {
  id: string;
  username: string;
  name: string;
  standName?: string | null;
  phone?: string | null;
  origin?: string | null;
  avatarUrl?: string | null;
  role: string;
  isTempPassword: number;
  boothCount: number;
  checkedInAt?: string | null;
  totalOmset: number;
  createdAt: string;
}

interface AdminUsersPanelProps {
  token: string;
}

export default function AdminUsersPanel({ token }: AdminUsersPanelProps) {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  // Create form
  const [name, setName] = useState('');
  const [standName, setStandName] = useState('');
  const [phone, setPhone] = useState('');
  const [origin, setOrigin] = useState('KAIL Agnia Care');
  const [customUsername, setCustomUsername] = useState('');
  const [creating, setCreating] = useState(false);

  const [generatedCreds, setGeneratedCreds] = useState<{
    name: string;
    standName?: string;
    username: string;
    temporaryPassword: string;
  } | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setUsers(await res.json());
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || 'Gagal memuat daftar akun tenant');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setCreating(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          standName,
          phone,
          origin,
          username: customUsername || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat akun');

      setGeneratedCreds({
        name,
        standName,
        username: data.generatedCredentials.username,
        temporaryPassword: data.generatedCredentials.temporaryPassword,
      });

      toast.success(`Akun ${data.generatedCredentials.username} berhasil dibuat!`);
      setName('');
      setStandName('');
      setPhone('');
      setCustomUsername('');
      fetchUsers();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleResetPassword = async (u: AdminUserItem) => {
    if (!window.confirm(`Reset password sementara untuk ${u.username} (${u.name})?`)) return;
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mereset password');

      setGeneratedCreds({
        name: u.name,
        standName: u.standName || undefined,
        username: data.username,
        temporaryPassword: data.temporaryPassword,
      });
      toast.success(`Password sementara baru untuk ${u.username} siap disalin!`);
      fetchUsers();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteUser = async (u: AdminUserItem) => {
    if (!window.confirm(`Hapus akun ${u.username} (${u.name})?`)) return;
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Gagal menghapus');
      }
      toast.success(`Akun ${u.username} dihapus`);
      fetchUsers();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const copyTelegramMessage = () => {
    if (!generatedCreds) return;
    const loginUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/login` : 'http://localhost:3000/login';
    const msg = `Assalamualaikum ${generatedCreds.name}${
      generatedCreds.standName ? ` (${generatedCreds.standName})` : ''
    },\n\nAkun Tenant Bazar Qini Nasional Pesantren Idrisiyyah Anda sudah aktif:\n• Username: ${
      generatedCreds.username
    }\n• Password Sementara: ${
      generatedCreds.temporaryPassword
    }\n• Link Login: ${loginUrl}\n\nSilakan login melalui portal tenant.`;
    navigator.clipboard.writeText(msg);
    toast.success('Pesan Telegram berhasil disalin!');
  };

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      (u.standName || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">
        User &amp; Telegram
      </h1>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_2fr] gap-4 items-start">
        {/* LEFT: Generate Account + Credentials */}
        <div className="grid gap-3.5">
          <form onSubmit={handleCreateUser} className="fresh-card p-4.5 grid gap-3">
            <h3 className="text-base font-extrabold text-[#0E1F1A]">Generate Akun Tenant</h3>

            <div>
              <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                Nama Pemilik / Penanggung Jawab *
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Ibu Ratnawati"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="fresh-field"
              />
            </div>

            <div>
              <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                Nama Stand / Usaha
              </label>
              <input
                type="text"
                placeholder="Contoh: Kedai Sedulur"
                value={standName}
                onChange={(e) => setStandName(e.target.value)}
                className="fresh-field"
              />
            </div>

            <div>
              <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                No. HP / Telegram
              </label>
              <input
                type="text"
                placeholder="08..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="fresh-field"
              />
            </div>

            <div>
              <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                Asal / Keterangan
              </label>
              <input
                type="text"
                placeholder="KAIL Agnia Care / Zawiyah / Umum"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="fresh-field"
              />
            </div>

            <div>
              <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                Username (Kosongkan = Auto-Generate)
              </label>
              <input
                type="text"
                placeholder="Otomatis dari nama stand/pemilik"
                value={customUsername}
                onChange={(e) => setCustomUsername(e.target.value)}
                className="fresh-field"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[46px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Membuat Akun...' : 'Buat & Generate Akun'}
            </button>
          </form>

          {generatedCreds && (
            <div className="fresh-card p-4.5 bg-[#DDF6EA]! border-[#BDEBD6]! grid gap-2.5">
              <h3 className="text-sm font-extrabold text-[#0A6B49]">Kredensial Tenant</h3>
              <p className="text-xs text-[#0E1F1A] leading-relaxed">
                Username: <b>{generatedCreds.username}</b>
                <br />
                Password sementara: <b>{generatedCreds.temporaryPassword}</b>
              </p>
              <button
                type="button"
                onClick={copyTelegramMessage}
                className="w-full min-h-[44px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Pesan untuk Telegram
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: Users & Alumni Table */}
        <div className="fresh-card p-4.5 grid gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <h3 className="text-base font-extrabold text-[#0E1F1A]">
              Daftar Akun Tenant &amp; Alumni ({filtered.length})
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="h-4 w-4 text-[#66746E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari username / stand / nama..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="fresh-field pl-9"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3E8E4] text-[11px] font-bold text-[#66746E] uppercase">
                  <th className="py-2.5 px-2">Tenant / Stand</th>
                  <th className="py-2.5 px-2">Username</th>
                  <th className="py-2.5 px-2">Stand</th>
                  <th className="py-2.5 px-2">Check-in</th>
                  <th className="py-2.5 px-2 text-right">Total Omset</th>
                  <th className="py-2.5 px-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F3F1]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#66746E] text-xs">
                      Memuat data akun...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#66746E] text-xs">
                      Belum ada akun tenant.
                    </td>
                  </tr>
                ) : (
                  filtered.map((u) => (
                    <tr key={u.id} className="hover:bg-[#F6F8F6]/70">
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[#EEF2EF] border border-[#E3E8E4] overflow-hidden grid place-items-center font-extrabold text-xs text-[#0B2B24] shrink-0">
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt={u.name} className="w-full h-full object-cover" />
                            ) : (
                              (u.name || u.username || 'T').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-[#0E1F1A]">
                              {u.standName || u.name}
                              {u.role === 'ADMIN' && (
                                <span className="ml-1.5 fresh-pill fresh-pill-ok text-[10px]!">
                                  ADMIN
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#66746E]">
                              {u.name} {u.origin ? `· ${u.origin}` : ''} {u.phone ? `· ${u.phone}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-xs text-[#2A3B35]">@{u.username}</td>
                      <td className="py-2.5 px-2 text-xs font-semibold text-[#0E1F1A]">
                        {u.boothCount} unit
                      </td>
                      <td className="py-2.5 px-2">
                        {u.checkedInAt ? (
                          <span className="fresh-pill fresh-pill-ok">
                            <CheckCircle2 className="h-3 w-3" />
                            {new Date(u.checkedInAt).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        ) : (
                          <span className="fresh-pill fresh-pill-lock">Belum</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold tabular-nums text-[#0A6B49]">
                        Rp {Number(u.totalOmset || 0).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleResetPassword(u)}
                            title="Reset Password Sementara"
                            className="p-2 rounded-xl bg-white hover:bg-[#F4F6F3] border border-[#E3E8E4] text-[#0E1F1A] cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                          {u.role !== 'ADMIN' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              title="Hapus Akun"
                              className="p-2 rounded-xl bg-[#FFEDE7] hover:bg-[#ffdcd1] text-[#A63A1B] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
