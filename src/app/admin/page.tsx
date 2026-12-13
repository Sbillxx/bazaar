'use client';

import React, { useEffect, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAuthStore, ADMIN_TOKEN_KEY } from '../../store/authStore';
import { useBoothStore, Booth } from '../../store/boothStore';
import { useSocket } from '../../hooks/useSocket';
import ColorPicker from '../../components/ui/ColorPicker';
import AdminUsersPanel from '../../components/admin/AdminUsersPanel';
import AdminBookingsPanel from '../../components/admin/AdminBookingsPanel';
import AdminReportsPanel from '../../components/admin/AdminReportsPanel';
import AdminSettingsPanel from '../../components/admin/AdminSettingsPanel';
import { Toaster, toast } from 'react-hot-toast';
import {
  Map as MapIcon,
  Wallet,
  Users,
  BarChart3,
  Settings,
  Trash2,
  Save,
  RotateCcw,
} from 'lucide-react';

const CanvasEditor = dynamic(
  () => import('../../components/canvas/CanvasEditor'),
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

export default function AdminEditorPage() {
  const router = useRouter();
  const { user, token, initialize, logout } = useAdminAuthStore();
  const {
    booths,
    layout,
    fetchBooths,
    fetchLayout,
    adminCreateBooth,
    adminUpdateBooth,
    adminDeleteBooth,
    adminSaveLayout,
    adminUploadLayoutImage,
    adminUpdateLayoutDimensions,
    selectedBoothId,
    setSelectedBoothId,
  } = useBoothStore();

  useSocket();

  const [activeTab, setActiveTab] = useState<'denah' | 'bookings' | 'users' | 'reports' | 'settings'>('denah');
  const [localBooths, setLocalBooths] = useState<Booth[]>([]);
  const [selectedBoothIds, setSelectedBoothIds] = useState<string[]>([]);
  const clipboardBoothsRef = useRef<Booth[]>([]);
  const pasteCountRef = useRef(0);

  // Sidebar creation parameters
  const [newAssetType, setNewAssetType] = useState<'tent' | 'table'>('tent');
  const [newBoothName, setNewBoothName] = useState('');
  const [newBoothCat, setNewBoothCat] = useState('Standar');
  const [newBoothColor, setNewBoothColor] = useState('#10b981');
  const [newBoothPrice, setNewBoothPrice] = useState(2000000);
  const [newBoothWidth, setNewBoothWidth] = useState(110);
  const [newBoothHeight, setNewBoothHeight] = useState(80);
  const [newBoothRotation, setNewBoothRotation] = useState(0);

  // Selected booth editing parameters
  const [editAssetType, setEditAssetType] = useState<'tent' | 'table'>('tent');
  const [editName, setEditName] = useState('');
  const [editCat, setEditCat] = useState('');
  const [editColor, setEditColor] = useState('#10b981');
  const [editPrice, setEditPrice] = useState(0);
  const [editStatus, setEditStatus] = useState<Booth['status']>('available');
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editWidth, setEditWidth] = useState(110);
  const [editHeight, setEditHeight] = useState(80);
  const [editRotation, setEditRotation] = useState(0);

  // Blueprint image uploader
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Canvas size settings
  const [layoutW, setLayoutW] = useState(1200);
  const [layoutH, setLayoutH] = useState(800);

  // Action loading states
  const [savingLayout, setSavingLayout] = useState(false);
  const [applyingPreset, setApplyingPreset] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);
  const [presets, setPresets] = useState<
    Array<{ id: string; name: string; isBuiltIn: boolean; boothCount: number }>
  >([
    {
      id: 'qini-default',
      name: 'Preset Qini Nasional (25 Standar + 8 Divisi)',
      isBuiltIn: true,
      boothCount: 33,
    },
  ]);
  const [selectedPresetId, setSelectedPresetId] = useState('qini-default');
  const [creatingBooth, setCreatingBooth] = useState(false);
  const [updatingProperties, setUpdatingProperties] = useState(false);
  const [deletingBooth, setDeletingBooth] = useState(false);

  // Quick-assign booth to registered tenant account
  const [tenantUsers, setTenantUsers] = useState<any[]>([]);
  const [quickAssignUserId, setQuickAssignUserId] = useState('');
  const [quickAssigning, setQuickAssigning] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      await initialize();
      const currentUser = useAdminAuthStore.getState().user;
      if (!currentUser || currentUser.role !== 'ADMIN') {
        router.push('/admin/login');
      }
    };
    checkAuth();
  }, [initialize, router]);

  const fetchPresets = async () => {
    try {
      const res = await fetch('/api/booths/presets');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          setPresets(list);
        }
      }
    } catch {
      // keep default
    }
  };

  useEffect(() => {
    fetchBooths();
    fetchLayout();
    fetchPresets();
  }, [fetchBooths, fetchLayout]);

  useEffect(() => {
    if (!token) return;
    fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (Array.isArray(list)) {
          setTenantUsers(
            list
              .filter((u: any) => u.role !== 'ADMIN')
              .sort((a: any, b: any) =>
                String(a.standName || a.name).localeCompare(String(b.standName || b.name))
              )
          );
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    setLocalBooths((prev) => {
      if (prev.length === 0) return booths;
      const prevMap = new Map(prev.map((b) => [b.id, b]));
      return booths.map((serverBooth) => {
        const local = prevMap.get(serverBooth.id);
        return local
          ? {
              ...serverBooth,
              x: local.x,
              y: local.y,
              width: local.width,
              height: local.height,
              rotation: local.rotation,
            }
          : serverBooth;
      });
    });
  }, [booths]);

  useEffect(() => {
    if (layout) {
      setLayoutW(layout.imgWidth);
      setLayoutH(layout.imgHeight);
    }
  }, [layout]);

  const activeSelected = localBooths.find((b) => b.id === selectedBoothId);
  useEffect(() => {
    if (activeSelected) {
      setEditAssetType(activeSelected.assetType === 'table' ? 'table' : 'tent');
      setEditName(activeSelected.name);
      setEditCat(activeSelected.category);
      setEditColor(
        activeSelected.color || (activeSelected.assetType === 'table' ? '#78350f' : '#10b981')
      );
      setEditPrice(activeSelected.price);
      setEditStatus(activeSelected.status);
      setEditOwnerName(activeSelected.ownerName || '');
      setEditWidth(activeSelected.width);
      setEditHeight(activeSelected.height);
      setEditRotation(activeSelected.rotation);
    } else {
      setEditAssetType('tent');
      setEditName('');
      setEditCat('');
      setEditColor('#10b981');
      setEditPrice(0);
      setEditStatus('available');
      setEditOwnerName('');
      setEditWidth(110);
      setEditHeight(80);
      setEditRotation(0);
    }
  }, [selectedBoothId, activeSelected]);

  const handleSelectAssetType = (type: 'tent' | 'table') => {
    setNewAssetType(type);
    if (type === 'table') {
      setNewBoothCat('Aset Meja');
      setNewBoothColor('#78350f');
      setNewBoothPrice(0);
      setNewBoothWidth(90);
      setNewBoothHeight(50);
    } else {
      setNewBoothCat('Standar');
      setNewBoothColor('#10b981');
      setNewBoothPrice(2000000);
      setNewBoothWidth(110);
      setNewBoothHeight(80);
    }
  };

  const handleCreateBooth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoothName || !token) return;

    setCreatingBooth(true);
    const centerX = Math.round(
      (layout?.imgWidth || 1000) / 2 - newBoothWidth / 2 + (localBooths.length % 5) * 24
    );
    const centerY = Math.round(
      (layout?.imgHeight || 800) / 2 - newBoothHeight / 2 + (localBooths.length % 5) * 24
    );

    const payload = {
      name: newBoothName,
      category: newBoothCat,
      color: newBoothColor,
      assetType: newAssetType,
      price: newBoothPrice,
      x: Math.max(20, centerX),
      y: Math.max(20, centerY),
      width: newBoothWidth,
      height: newBoothHeight,
      rotation: newBoothRotation,
    };

    const createdBooth = await adminCreateBooth(payload, token);
    setCreatingBooth(false);

    if (createdBooth) {
      toast.success(
        `${newAssetType === 'table' ? 'Meja' : 'Tenda'} "${createdBooth.name}" dibuat! Silakan geser di denah.`
      );
      setNewBoothName('');
      setNewBoothRotation(0);
      setLocalBooths((prev) =>
        prev.some((b) => b.id === createdBooth.id)
          ? prev
          : [...prev, createdBooth].sort((a, b) =>
              a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
            )
      );
      setSelectedBoothId(createdBooth.id);
    } else {
      toast.error('Gagal membuat aset.');
    }
  };

  const handleQuickAssignBooth = async () => {
    if (!activeSelected || !token) return;
    if (!quickAssignUserId) {
      toast.error('Pilih akun tenant terlebih dahulu');
      return;
    }
    setQuickAssigning(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          boothId: activeSelected.id,
          userId: quickAssignUserId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mendaftarkan tenda ke tenant');
      toast.success(`Tenda ${activeSelected.name} berhasil didaftarkan (Pending)!`);
      setQuickAssignUserId('');
      await fetchBooths();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setQuickAssigning(false);
    }
  };

  const handleUpdateProperties = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBoothId || !token) return;

    setUpdatingProperties(true);
    const payload = {
      assetType: editAssetType,
      name: editName,
      category: editCat,
      color: editColor,
      price: editPrice,
      status: editStatus,
      ownerName:
        editStatus === 'available' || editStatus === 'disabled' ? null : editOwnerName || null,
      ownerId:
        editStatus === 'available' || editStatus === 'disabled'
          ? null
          : activeSelected?.ownerId || null,
      width: editWidth,
      height: editHeight,
      rotation: editRotation,
    };

    const success = await adminUpdateBooth(selectedBoothId, payload, token);
    setUpdatingProperties(false);

    if (success) {
      toast.success('Properti disimpan');
      fetchBooths();
    } else {
      toast.error('Gagal memperbarui properti booth.');
    }
  };

  const handleDeleteBoothById = async (boothToDelete: Booth) => {
    if (!token) return;
    if (!window.confirm(`Apakah Anda yakin ingin menghapus "${boothToDelete.name}"?`)) return;

    setDeletingBooth(true);
    const success = await adminDeleteBooth(boothToDelete.id, token);
    setDeletingBooth(false);

    if (success) {
      toast.success(`"${boothToDelete.name}" berhasil dihapus.`);
      if (selectedBoothId === boothToDelete.id) {
        setSelectedBoothId(null);
      }
      setLocalBooths((prev) => prev.filter((b) => b.id !== boothToDelete.id));
      fetchBooths();
    } else {
      toast.error('Gagal menghapus booth.');
    }
  };

  const handleDeleteBooth = async () => {
    if (!activeSelected) return;
    await handleDeleteBoothById(activeSelected);
  };

  const handleSelectBooth = React.useCallback(
    (booth: Booth, isMulti = false) => {
      if (isMulti) {
        const exists = selectedBoothIds.includes(booth.id);
        const next = exists
          ? selectedBoothIds.filter((id) => id !== booth.id)
          : [...selectedBoothIds, booth.id];
        setSelectedBoothIds(next);
        setSelectedBoothId(next.length > 0 ? next[next.length - 1] : null);
      } else {
        setSelectedBoothIds([booth.id]);
        setSelectedBoothId(booth.id);
      }
    },
    [selectedBoothIds, setSelectedBoothId]
  );

  const handleClearSelection = React.useCallback(() => {
    setSelectedBoothIds([]);
    setSelectedBoothId(null);
  }, [setSelectedBoothId]);

  const getNextSequentialName = (rawName: string, usedNames: Set<string>): string => {
    const trimmed = String(rawName || 'Stand').trim();
    const match = trimmed.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1];
      let num = parseInt(match[2], 10) + 1;
      while (usedNames.has(`${prefix}${num}`.toLowerCase())) {
        num += 1;
      }
      const nextName = `${prefix}${num}`;
      usedNames.add(nextName.toLowerCase());
      return nextName;
    }
    let idx = 2;
    while (usedNames.has(`${trimmed} ${idx}`.toLowerCase())) {
      idx += 1;
    }
    const nextName = `${trimmed} ${idx}`;
    usedNames.add(nextName.toLowerCase());
    return nextName;
  };

  const handleBulkDeleteSelected = React.useCallback(async () => {
    if (!token) return;
    const idsToDelete =
      selectedBoothIds.length > 0
        ? selectedBoothIds
        : selectedBoothId
          ? [selectedBoothId]
          : [];
    if (idsToDelete.length === 0) return;

    const msg =
      idsToDelete.length === 1
        ? `Hapus "${localBooths.find((b) => b.id === idsToDelete[0])?.name || 'stand'}" terpilih?`
        : `Hapus ${idsToDelete.length} tenda/aset yang dipilih sekaligus?`;
    if (!window.confirm(msg)) return;

    setDeletingBooth(true);
    let deletedCount = 0;
    for (const id of idsToDelete) {
      const ok = await adminDeleteBooth(id, token);
      if (ok) deletedCount++;
    }
    setDeletingBooth(false);

    if (deletedCount > 0) {
      toast.success(`${deletedCount} tenda/aset berhasil dihapus.`);
      setSelectedBoothIds([]);
      setSelectedBoothId(null);
      setLocalBooths((prev) => prev.filter((b) => !idsToDelete.includes(b.id)));
      fetchBooths();
    } else {
      toast.error('Gagal menghapus tenda/aset.');
    }
  }, [
    token,
    selectedBoothIds,
    selectedBoothId,
    localBooths,
    adminDeleteBooth,
    setSelectedBoothId,
    fetchBooths,
  ]);

  // Keyboard shortcuts for PC Denah Editor (Ctrl+A, Ctrl+C, Ctrl+V, Delete/Backspace, Escape)
  useEffect(() => {
    if (activeTab !== 'denah') return;

    const onKeyDown = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      const isMod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // Ctrl + A: Select all booths
      if (isMod && key === 'a') {
        if (localBooths.length === 0) return;
        e.preventDefault();
        const allIds = localBooths.map((b) => b.id);
        setSelectedBoothIds(allIds);
        setSelectedBoothId(allIds[0]);
        toast.success(`${allIds.length} tenda/aset dipilih (Delete untuk hapus · Ctrl+C untuk salin)`);
        return;
      }

      // Ctrl + C: Copy selected booths
      if (isMod && key === 'c') {
        const ids =
          selectedBoothIds.length > 0
            ? selectedBoothIds
            : selectedBoothId
              ? [selectedBoothId]
              : [];
        if (ids.length === 0) return;
        e.preventDefault();
        const copied = localBooths.filter((b) => ids.includes(b.id));
        clipboardBoothsRef.current = copied;
        pasteCountRef.current = 0;
        toast.success(`${copied.length} stand/aset disalin (tekan Ctrl+V untuk tempel)`);
        return;
      }

      // Ctrl + V: Paste copied booths with sequential numbers
      if (isMod && key === 'v') {
        if (clipboardBoothsRef.current.length === 0 || !token) return;
        e.preventDefault();
        pasteCountRef.current += 1;
        const offset = 24 * pasteCountRef.current;
        const usedNames = new Set(localBooths.map((b) => b.name.trim().toLowerCase()));

        const createdList: Booth[] = [];
        for (const src of clipboardBoothsRef.current) {
          const nextName = getNextSequentialName(src.name, usedNames);
          const created = await adminCreateBooth(
            {
              name: nextName,
              category: src.category,
              color: src.color || '#84cc16',
              assetType: src.assetType || 'tent',
              price: src.price,
              x: Math.round(src.x + offset),
              y: Math.round(src.y + offset),
              width: src.width,
              height: src.height,
              rotation: src.rotation,
            },
            token
          );
          if (created) createdList.push(created);
        }

        if (createdList.length > 0) {
          setLocalBooths((prev) => {
            const existingIds = new Set(prev.map((b) => b.id));
            const uniqueNew = createdList.filter((c) => !existingIds.has(c.id));
            return [...prev, ...uniqueNew].sort((a, b) =>
              a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
            );
          });
          const newIds = createdList.map((c) => c.id);
          setSelectedBoothIds(newIds);
          setSelectedBoothId(newIds[0]);
          toast.success(
            `Berhasil ditempel: ${createdList.map((c) => c.name).join(', ')}`
          );
        }
        return;
      }

      // Delete / Backspace: Bulk delete selected booths
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const ids =
          selectedBoothIds.length > 0
            ? selectedBoothIds
            : selectedBoothId
              ? [selectedBoothId]
              : [];
        if (ids.length === 0) return;
        e.preventDefault();
        handleBulkDeleteSelected();
        return;
      }

      // Escape: Clear selection
      if (e.key === 'Escape') {
        setSelectedBoothIds([]);
        setSelectedBoothId(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    localBooths,
    selectedBoothIds,
    selectedBoothId,
    token,
    adminCreateBooth,
    setSelectedBoothId,
    handleBulkDeleteSelected,
  ]);

  const handleSaveBulkLayout = async () => {
    if (!token) return;

    setSavingLayout(true);
    const coordinates = localBooths.map((b) => ({
      id: b.id,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      rotation: b.rotation,
    }));

    const success = await adminSaveLayout(coordinates, token);
    setSavingLayout(false);

    if (success) {
      toast.success('Layout tersimpan');
      fetchBooths();
    } else {
      toast.error('Gagal menyimpan tata letak.');
    }
  };

  const handleApplyQiniPreset = async () => {
    if (!token || applyingPreset) return;
    const chosen = presets.find((p) => p.id === selectedPresetId);
    const confirmed = window.confirm(
      `Terapkan preset "${chosen?.name || 'Preset Qini'}" (${chosen?.boothCount || 33} tenda)?\nTenda dengan nomor yang sama akan disesuaikan posisi & ukurannya tanpa menghapus data booking.`
    );
    if (!confirmed) return;

    setApplyingPreset(true);
    try {
      const res = await fetch('/api/booths/apply-preset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ presetId: selectedPresetId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menerapkan preset denah');
      toast.success(
        `Preset diterapkan (${data.createdCount} baru, ${data.updatedCount} diperbarui) & live di web!`
      );
      await fetchBooths();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menerapkan preset denah');
    } finally {
      setApplyingPreset(false);
    }
  };

  const handleSaveCurrentAsPreset = async () => {
    if (!token || savingPreset) return;
    const name = window.prompt('Simpan posisi tenda saat ini sebagai preset baru.\nMasukkan nama preset:', 'Qini Nasional Custom');
    if (!name || !name.trim()) return;

    setSavingPreset(true);
    try {
      const res = await fetch('/api/booths/presets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan preset');
      toast.success(`Preset "${data.preset.name}" berhasil disimpan!`);
      await fetchPresets();
      setSelectedPresetId(data.preset.id);
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan preset');
    } finally {
      setSavingPreset(false);
    }
  };

  const handleDeleteSelectedPreset = async () => {
    if (!token || selectedPresetId === 'qini-default') return;
    const chosen = presets.find((p) => p.id === selectedPresetId);
    if (!window.confirm(`Hapus preset "${chosen?.name}"?`)) return;

    try {
      const res = await fetch(`/api/booths/presets?id=${encodeURIComponent(selectedPresetId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Gagal menghapus preset');
      toast.success('Preset dihapus');
      setSelectedPresetId('qini-default');
      await fetchPresets();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menghapus preset');
    }
  };

  const uploadBlueprintFile = async (file: File) => {
    if (uploadingImage) return;

    const currentToken =
      token || (typeof window !== 'undefined' ? localStorage.getItem(ADMIN_TOKEN_KEY) : null);
    if (!currentToken) {
      toast.error('Token autentikasi tidak ditemukan. Silakan login ulang.');
      return;
    }

    setUploadingImage(true);
    const loader = toast.loading('Membaca dimensi gambar...');

    try {
      const { width: naturalW, height: naturalH } = await new Promise<{
        width: number;
        height: number;
      }>((resolve) => {
        const imgUrl = URL.createObjectURL(file);
        const img = new window.Image();
        img.onload = () => {
          const dims = {
            width: img.naturalWidth || 1200,
            height: img.naturalHeight || 800,
          };
          URL.revokeObjectURL(imgUrl);
          resolve(dims);
        };
        img.onerror = () => {
          URL.revokeObjectURL(imgUrl);
          resolve({ width: 1200, height: 800 });
        };
        img.src = imgUrl;
      });

      toast.loading('Mengunggah gambar blueprint...', { id: loader });
      const success = await adminUploadLayoutImage(file, currentToken, naturalW, naturalH);

      if (success) {
        toast.success(`Denah berhasil diunggah (${naturalW}×${naturalH}px)!`, { id: loader });
        setFileToUpload(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        setLayoutW(naturalW);
        setLayoutH(naturalH);
        await fetchLayout();
      } else {
        const errMsg = useBoothStore.getState().error || 'Gagal mengunggah gambar blueprint.';
        toast.error(errMsg, { id: loader });
      }
    } catch (err: any) {
      toast.error(err?.message || 'Terjadi kesalahan saat mengunggah gambar.', { id: loader });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToUpload) return;
    await uploadBlueprintFile(fileToUpload);
  };

  const handleUpdateDimensions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const success = await adminUpdateLayoutDimensions(layoutW, layoutH, token);
    if (success) {
      toast.success('Luas canvas diperbarui');
      fetchLayout();
    } else {
      toast.error('Gagal memperbarui dimensi.');
    }
  };

  const handleResetDraft = () => {
    setLocalBooths(booths);
    toast.success('Draf layout dikembalikan ke posisi database.');
  };

  const handleLogout = () => {
    logout();
    router.push('/admin/login');
  };

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-[#F4F6F3] flex items-center justify-center text-[#66746E] font-bold text-sm">
        Memuat Panel Admin...
      </div>
    );
  }

  const tabs: {
    id: 'denah' | 'bookings' | 'users' | 'reports' | 'settings';
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'denah', label: 'Denah & Aset', mobileLabel: 'Denah', icon: <MapIcon className="h-5 w-5" /> },
    { id: 'bookings', label: 'Komitmen & Bayar', mobileLabel: 'Bayar', icon: <Wallet className="h-5 w-5" /> },
    { id: 'users', label: 'User & Telegram', mobileLabel: 'User', icon: <Users className="h-5 w-5" /> },
    { id: 'reports', label: 'Omset & LPJ', mobileLabel: 'Omset', icon: <BarChart3 className="h-5 w-5" /> },
    { id: 'settings', label: 'Setting Admin', mobileLabel: 'Setting', icon: <Settings className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F3] text-[#0E1F1A] lg:flex">
      <Toaster position="top-center" />

      {/* Desktop Sticky Sidebar matching BazaarSpace Admin.html */}
      <aside className="hidden lg:flex flex-col sticky top-0 h-screen w-[272px] bg-[#0B2B24] text-white px-4 py-5.5 shrink-0">
        <div className="flex items-center gap-2.5 font-extrabold text-lg mb-6.5">
          <span
            className="w-10 h-10 rounded-[14px] grid place-items-center text-[#04281e]"
            style={{ background: 'linear-gradient(135deg, #10B981, #34E0A5)' }}
          >
            <MapIcon className="h-5 w-5" />
          </span>
          <span>BazaarSpace Admin</span>
        </div>

        <nav className="grid gap-1">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-2xl font-bold text-sm text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/14 text-white'
                    : 'text-white/70 hover:bg-white/8 hover:text-white'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}

          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl font-bold text-sm text-white/70 hover:bg-white/8 hover:text-white mt-2.5 transition-colors"
          >
            <MapIcon className="h-5 w-5" />
            <span>Lihat Denah Publik</span>
          </Link>
        </nav>

        <div className="mt-auto bg-white/8 rounded-[18px] p-3 flex items-center gap-2.5">
          <div
            className="w-10 h-10 rounded-[14px] grid place-items-center font-extrabold text-white shrink-0 overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #FF7A59, #FFB36B)' }}
          >
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user.name?.charAt(0).toUpperCase() || 'A'
            )}
          </div>
          <div className="flex-1 min-w-0">
            <b className="block text-sm font-bold truncate">{user.name}</b>
            <div className="text-xs text-white/70">Panitia</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[38px] px-3 rounded-2xl bg-white text-[#0E1F1A] text-xs font-bold hover:bg-[#F4F6F3] cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 max-w-[1280px] mx-auto px-4 lg:px-8 pb-28 lg:pb-12 pt-3 lg:pt-6">
        {/* Mobile Sticky Header */}
        <div className="lg:hidden sticky top-0 z-30 bg-[#F4F6F3]/98 flex items-center justify-between py-3 mb-2">
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-xl grid place-items-center text-[#04281e]"
              style={{ background: 'linear-gradient(135deg, #10B981, #34E0A5)' }}
            >
              <MapIcon className="h-4 w-4" />
            </span>
            <b className="text-base font-extrabold text-[#0E1F1A]">BazaarSpace Admin</b>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[38px] px-3.5 rounded-2xl bg-white border-[1.5px] border-[#E3E8E4] text-xs font-bold text-[#0E1F1A] cursor-pointer"
          >
            Keluar
          </button>
        </div>

        {activeTab === 'bookings' && token && (
          <AdminBookingsPanel token={token} onChanged={fetchBooths} />
        )}

        {activeTab === 'users' && token && <AdminUsersPanel token={token} />}

        {activeTab === 'reports' && token && <AdminReportsPanel token={token} />}

        {activeTab === 'settings' && token && (
          <AdminSettingsPanel token={token} onEditionChanged={fetchBooths} />
        )}

        {activeTab === 'denah' && (
          <div className="grid gap-4">
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1F1A]">
                  Event Denah Editor
                </h1>
                <p className="text-xs sm:text-sm text-[#66746E] mt-0.5">
                  Geser booth di kanvas, atur ukuran dan rotasi lewat panel properti.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="min-h-[44px] px-4 rounded-2xl bg-white hover:bg-[#F4F6F3] border-[1.5px] border-[#E3E8E4] text-xs sm:text-sm font-bold text-[#0E1F1A] flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Draf
                </button>
                <button
                  type="button"
                  disabled={savingLayout}
                  onClick={handleSaveBulkLayout}
                  className="min-h-[44px] px-4.5 rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingLayout ? 'Menyimpan...' : 'Simpan Layout Denah'}
                </button>
              </div>
            </div>

            {/* Preset Posisi Denah Bar */}
            <div className="fresh-card p-3.5 sm:px-4.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <span className="text-xs font-extrabold text-[#0E1F1A] whitespace-nowrap">
                  📌 Preset Posisi Tenda:
                </span>
                <select
                  value={selectedPresetId}
                  onChange={(e) => setSelectedPresetId(e.target.value)}
                  className="fresh-field max-w-[340px] min-h-[38px] text-xs font-bold"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.boothCount} tenda)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={applyingPreset}
                  onClick={handleApplyQiniPreset}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] text-xs font-bold text-[#1E40AF] cursor-pointer disabled:opacity-50"
                >
                  {applyingPreset ? 'Memuat...' : 'Muat Preset ke Web'}
                </button>
                {selectedPresetId !== 'qini-default' && (
                  <button
                    type="button"
                    onClick={handleDeleteSelectedPreset}
                    className="min-h-[38px] px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-xs font-bold text-[#BE123C] cursor-pointer"
                  >
                    Hapus Preset
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={savingPreset}
                onClick={handleSaveCurrentAsPreset}
                className="min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-[#F4F6F3] border-[1.5px] border-[#E3E8E4] text-xs font-bold text-[#0E1F1A] cursor-pointer disabled:opacity-50"
              >
                {savingPreset ? 'Menyimpan...' : '+ Simpan Posisi Sekarang jadi Preset'}
              </button>
            </div>

            {/* 2-Col Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_350px] gap-4 items-start">
              {/* LEFT: Canvas + Asset Grid */}
              <div className="grid gap-4 min-w-0">
                <div className="fresh-card p-3.5 sm:p-4.5 min-w-0 overflow-hidden">
                  <div className="relative">
                    <CanvasEditor
                      onBoothSelect={handleSelectBooth}
                      onClearSelection={handleClearSelection}
                      selectedBoothIds={selectedBoothIds}
                      localBooths={localBooths}
                      setLocalBooths={setLocalBooths}
                    />
                    <MiniMap />
                    <ZoomControls />
                  </div>
                  <div className="mt-3 rounded-[14px] bg-[#E3F1FF] text-[#14548F] px-3.5 py-2.5 text-xs font-semibold">
                    Tips PC: <b>Klik</b> pilih 1 · <b>Ctrl + Klik</b> multi-pilih · <b>Ctrl + A</b>{' '}
                    pilih semua · <b>Ctrl + C / V</b> duplikat berurutan · <b>Delete</b> hapus
                    terpilih.
                  </div>
                </div>

                {/* Daftar Tenda / Booth Dibuat */}
                <div className="fresh-card p-4.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-base font-extrabold text-[#0E1F1A]">
                      Daftar Tenda / Booth Dibuat ({localBooths.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      {selectedBoothIds.length > 0 && (
                        <button
                          type="button"
                          disabled={deletingBooth}
                          onClick={handleBulkDeleteSelected}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-xs font-bold text-[#BE123C] cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Terpilih ({selectedBoothIds.length})
                        </button>
                      )}
                      <span className="text-xs text-[#66746E]">
                        Klik / Ctrl+Klik item untuk memilih
                      </span>
                    </div>
                  </div>

                  {localBooths.length === 0 ? (
                    <div className="rounded-2xl border-[1.5px] border-dashed border-[#CFD6D1] p-6 text-center text-xs text-[#66746E]">
                      Belum ada booth. Tambahkan lewat panel kanan.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                      {localBooths.map((booth) => {
                        const isSelected =
                          selectedBoothIds.includes(booth.id) || selectedBoothId === booth.id;
                        const statusMap: Record<string, { label: string; cls: string }> = {
                          available: { label: 'Tersedia', cls: 'fresh-pill-lock' },
                          pending: { label: 'Komitmen', cls: 'fresh-pill-pend' },
                          dp: { label: 'DP', cls: 'fresh-pill-dp' },
                          lunas: { label: 'Lunas', cls: 'fresh-pill-ok' },
                          booked: { label: 'Lunas', cls: 'fresh-pill-ok' },
                          sold: { label: 'Lunas', cls: 'fresh-pill-ok' },
                          disabled: { label: 'Non-aktif', cls: 'fresh-pill-lock' },
                        };
                        const badge = statusMap[booth.status] || statusMap.available;

                        return (
                          <div
                            key={booth.id}
                            onClick={(e) =>
                              handleSelectBooth(booth, Boolean(e.ctrlKey || e.metaKey || e.shiftKey))
                            }
                            className={`rounded-2xl border-[1.5px] p-3 cursor-pointer transition-colors ${
                              isSelected
                                ? 'border-[#10B981] bg-[#F3FBF7]'
                                : 'border-[#E3E8E4] bg-white hover:border-[#c6d0c9]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                                  style={{
                                    backgroundColor:
                                      booth.color ||
                                      (booth.assetType === 'table' ? '#78350f' : '#10b981'),
                                  }}
                                />
                                <b className="text-sm font-extrabold text-[#0E1F1A] truncate">
                                  {booth.name}
                                </b>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteBoothById(booth);
                                }}
                                aria-label={`Hapus ${booth.name}`}
                                className="p-1.5 rounded-xl bg-[#FFEDE7] hover:bg-[#ffdcd1] text-[#A63A1B] cursor-pointer shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex flex-wrap gap-1.5 my-2">
                              <span className="fresh-pill fresh-pill-lock">
                                {booth.assetType === 'table' ? 'Meja' : 'Tenda'}
                              </span>
                              <span className={`fresh-pill ${badge.cls}`}>{badge.label}</span>
                            </div>

                            <div className="text-[11px] text-[#66746E] font-medium truncate">
                              {booth.category} &middot; {Math.round(booth.width)}×
                              {Math.round(booth.height)}px &middot; {Math.round(booth.rotation)}°
                              {!(booth.assetType === 'table' && booth.price === 0) &&
                                ` · Rp ${booth.price.toLocaleString('id-ID')}`}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT: Control Cards matching BazaarSpace Admin.html */}
              <div className="grid gap-4">
                {/* 1. Upload Denah Event */}
                <form onSubmit={handleUploadImage} className="fresh-card p-4.5 grid gap-3">
                  <h3 className="text-base font-extrabold text-[#0E1F1A]">Upload Denah Event</h3>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const selected = e.target.files?.[0] || null;
                      setFileToUpload(selected);
                      if (selected) {
                        uploadBlueprintFile(selected);
                      }
                    }}
                    className="fresh-field py-2.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[#EEF2EF] file:px-2.5 file:py-1 file:text-xs file:font-bold"
                  />
                  <button
                    type="submit"
                    disabled={!fileToUpload || uploadingImage}
                    className="w-full min-h-[44px] rounded-2xl bg-white hover:bg-[#F4F6F3] border-[1.5px] border-[#E3E8E4] text-xs font-bold text-[#0E1F1A] cursor-pointer disabled:opacity-45"
                  >
                    {uploadingImage ? 'Mengunggah...' : 'Upload Background Denah'}
                  </button>
                </form>

                {/* 2. Skala Dimensi Peta */}
                <form onSubmit={handleUpdateDimensions} className="fresh-card p-4.5 grid gap-3">
                  <h3 className="text-base font-extrabold text-[#0E1F1A]">
                    Skala Dimensi Peta (px)
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                        Lebar (Width)
                      </label>
                      <input
                        type="number"
                        value={layoutW}
                        onChange={(e) => setLayoutW(parseInt(e.target.value, 10) || 1200)}
                        className="fresh-field"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                        Tinggi (Height)
                      </label>
                      <input
                        type="number"
                        value={layoutH}
                        onChange={(e) => setLayoutH(parseInt(e.target.value, 10) || 800)}
                        className="fresh-field"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-2xl bg-white hover:bg-[#F4F6F3] border-[1.5px] border-[#E3E8E4] text-xs font-bold text-[#0E1F1A] cursor-pointer"
                  >
                    Perbarui Luas Canvas
                  </button>
                </form>

                {/* 3. Tambah Booth / Aset Baru */}
                <form onSubmit={handleCreateBooth} className="fresh-card p-4.5 grid gap-3">
                  <h3 className="text-base font-extrabold text-[#0E1F1A]">
                    Tambah Booth / Aset Baru
                  </h3>

                  <div className="grid grid-cols-2 bg-[#EDF1EE] rounded-[14px] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => handleSelectAssetType('tent')}
                      className={`min-h-[40px] rounded-[11px] text-xs font-bold cursor-pointer transition-all ${
                        newAssetType === 'tent'
                          ? 'bg-white text-[#0E1F1A] shadow-xs'
                          : 'text-[#66746E]'
                      }`}
                    >
                      ⛺ Tenda / Booth
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectAssetType('table')}
                      className={`min-h-[40px] rounded-[11px] text-xs font-bold cursor-pointer transition-all ${
                        newAssetType === 'table'
                          ? 'bg-white text-[#0E1F1A] shadow-xs'
                          : 'text-[#66746E]'
                      }`}
                    >
                      🪑 Meja
                    </button>
                  </div>

                  {newAssetType === 'tent' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setNewBoothCat('Standar 2x2');
                          setNewBoothColor('#84cc16');
                          setNewBoothPrice(2000000);
                          setNewBoothWidth(34);
                          setNewBoothHeight(34);
                        }}
                        className="min-h-[36px] rounded-xl border border-[#D9F99D] bg-[#F7FEE7] hover:bg-[#ECFCCB] text-[11px] font-bold text-[#3F6212] cursor-pointer"
                      >
                        🟩 2×2 Standar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewBoothCat('Divisi 3x3');
                          setNewBoothColor('#2563eb');
                          setNewBoothPrice(0);
                          setNewBoothWidth(50);
                          setNewBoothHeight(50);
                        }}
                        className="min-h-[36px] rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[11px] font-bold text-[#1E40AF] cursor-pointer"
                      >
                        🟦 3×3 Divisi
                      </button>
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                      {newAssetType === 'table' ? 'Nama / Kode Meja' : 'Nomor / Nama Booth'}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={newAssetType === 'table' ? 'Meja 01' : 'A13'}
                      value={newBoothName}
                      onChange={(e) => setNewBoothName(e.target.value)}
                      className="fresh-field"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-xs text-[#2A3B35] mb-1">Kategori</label>
                    <input
                      type="text"
                      required
                      value={newBoothCat}
                      onChange={(e) => setNewBoothCat(e.target.value)}
                      className="fresh-field"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                      Harga Sewa (IDR)
                    </label>
                    <input
                      type="number"
                      required
                      value={newBoothPrice}
                      onChange={(e) => setNewBoothPrice(parseInt(e.target.value, 10) || 0)}
                      className="fresh-field"
                    />
                  </div>

                  <ColorPicker
                    value={newBoothColor}
                    onChange={setNewBoothColor}
                    label="Warna Aset"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold text-[11px] text-[#2A3B35] mb-1">
                        Lebar (W)
                      </label>
                      <input
                        type="number"
                        required
                        value={newBoothWidth}
                        onChange={(e) => setNewBoothWidth(parseInt(e.target.value, 10) || 80)}
                        className="fresh-field px-2.5"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[11px] text-[#2A3B35] mb-1">
                        Tinggi (H)
                      </label>
                      <input
                        type="number"
                        required
                        value={newBoothHeight}
                        onChange={(e) => setNewBoothHeight(parseInt(e.target.value, 10) || 60)}
                        className="fresh-field px-2.5"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[11px] text-[#2A3B35] mb-1">
                        Rotasi (°)
                      </label>
                      <input
                        type="number"
                        required
                        value={newBoothRotation}
                        onChange={(e) => setNewBoothRotation(parseInt(e.target.value, 10) || 0)}
                        className="fresh-field px-2.5"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={creatingBooth}
                    className="w-full min-h-[46px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                  >
                    {creatingBooth ? 'Menambahkan...' : 'Tambah ke Denah'}
                  </button>
                </form>

                {/* 4. Properti Terpilih */}
                <div className="fresh-card p-4.5 grid gap-3">
                  {activeSelected ? (
                    <>
                      <h3 className="text-base font-extrabold text-[#0E1F1A]">
                        Properti Terpilih: {activeSelected.name}
                      </h3>

                      {activeSelected.status === 'available' &&
                        activeSelected.assetType !== 'table' && (
                          <div className="rounded-[18px] bg-[#FFEDE7] border border-[#FFD3C6] p-3.5 grid gap-2.5">
                            <b className="text-xs font-extrabold text-[#A63A1B]">
                              Daftarkan {activeSelected.name} ke Akun Tenant
                            </b>
                            <select
                              value={quickAssignUserId}
                              onChange={(e) => setQuickAssignUserId(e.target.value)}
                              className="fresh-field bg-white"
                            >
                              <option value="">-- Pilih Akun Tenant Terdaftar --</option>
                              {tenantUsers.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.standName || u.name} ({u.name} • @{u.username})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={quickAssigning || !quickAssignUserId}
                              onClick={handleQuickAssignBooth}
                              className="w-full min-h-[44px] rounded-2xl bg-[#10B981] hover:bg-[#0B8F63] text-[#04281e] text-xs font-bold cursor-pointer disabled:opacity-45"
                            >
                              {quickAssigning ? 'Mendaftarkan...' : 'Daftarkan ke Tenant (Pending)'}
                            </button>
                          </div>
                        )}

                      <form onSubmit={handleUpdateProperties} className="grid gap-3">
                        <div>
                          <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                            Tipe Aset
                          </label>
                          <select
                            value={editAssetType}
                            onChange={(e) => {
                              const nextType = e.target.value as 'tent' | 'table';
                              setEditAssetType(nextType);
                              if (selectedBoothId) {
                                setLocalBooths((prev) =>
                                  prev.map((b) =>
                                    b.id === selectedBoothId ? { ...b, assetType: nextType } : b
                                  )
                                );
                              }
                            }}
                            className="fresh-field cursor-pointer"
                          >
                            <option value="tent">Tenda / Booth</option>
                            <option value="table">Meja</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                            Nama Aset
                          </label>
                          <input
                            type="text"
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="fresh-field"
                          />
                        </div>

                        <ColorPicker
                          value={editColor}
                          onChange={(hex) => {
                            setEditColor(hex);
                            if (selectedBoothId) {
                              setLocalBooths((prev) =>
                                prev.map((b) =>
                                  b.id === selectedBoothId ? { ...b, color: hex } : b
                                )
                              );
                            }
                          }}
                          label="Warna"
                        />

                        <div>
                          <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                            Kategori
                          </label>
                          <input
                            type="text"
                            required
                            value={editCat}
                            onChange={(e) => setEditCat(e.target.value)}
                            className="fresh-field"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                            Harga (IDR)
                          </label>
                          <input
                            type="number"
                            required
                            value={editPrice}
                            onChange={(e) => setEditPrice(parseInt(e.target.value, 10) || 0)}
                            className="fresh-field"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                            Status
                          </label>
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as any)}
                            className="fresh-field cursor-pointer"
                          >
                            <option value="available">Tersedia</option>
                            <option value="pending">Pending / Komitmen</option>
                            <option value="dp">DP</option>
                            <option value="lunas">Lunas</option>
                            <option value="disabled">Non-aktif</option>
                          </select>
                        </div>

                        {['pending', 'dp', 'lunas', 'booked', 'sold'].includes(editStatus) && (
                          <div>
                            <label className="block font-bold text-xs text-[#2A3B35] mb-1">
                              Nama Penyewa (Tenant)
                            </label>
                            <input
                              type="text"
                              placeholder="Nama Merchant/Penyewa"
                              value={editOwnerName}
                              onChange={(e) => setEditOwnerName(e.target.value)}
                              className="fresh-field"
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block font-bold text-[11px] text-[#2A3B35] mb-1">
                              Lebar (W)
                            </label>
                            <input
                              type="number"
                              required
                              value={editWidth}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10) || 0;
                                setEditWidth(val);
                                if (selectedBoothId) {
                                  setLocalBooths((prev) =>
                                    prev.map((b) =>
                                      b.id === selectedBoothId ? { ...b, width: val } : b
                                    )
                                  );
                                }
                              }}
                              className="fresh-field px-2.5"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-[11px] text-[#2A3B35] mb-1">
                              Tinggi (H)
                            </label>
                            <input
                              type="number"
                              required
                              value={editHeight}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10) || 0;
                                setEditHeight(val);
                                if (selectedBoothId) {
                                  setLocalBooths((prev) =>
                                    prev.map((b) =>
                                      b.id === selectedBoothId ? { ...b, height: val } : b
                                    )
                                  );
                                }
                              }}
                              className="fresh-field px-2.5"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-[11px] text-[#2A3B35] mb-1">
                              Rotasi (°)
                            </label>
                            <input
                              type="number"
                              required
                              value={editRotation}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10) || 0;
                                setEditRotation(val);
                                if (selectedBoothId) {
                                  setLocalBooths((prev) =>
                                    prev.map((b) =>
                                      b.id === selectedBoothId ? { ...b, rotation: val } : b
                                    )
                                  );
                                }
                              }}
                              className="fresh-field px-2.5"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <button
                            type="submit"
                            disabled={updatingProperties}
                            className="min-h-[44px] rounded-2xl bg-[#0B2B24] hover:bg-[#134B3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {updatingProperties ? 'Menyimpan...' : 'Simpan Properti'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingBooth}
                            onClick={handleDeleteBooth}
                            className="min-h-[44px] rounded-2xl bg-[#FFEDE7] hover:bg-[#ffdcd1] text-[#A63A1B] text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Hapus Aset
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <>
                      <h3 className="text-base font-extrabold text-[#0E1F1A]">Properti Terpilih</h3>
                      <div className="rounded-2xl border-[1.5px] border-dashed border-[#CFD6D1] p-6 text-center text-xs text-[#66746E]">
                        Pilih booth di kanvas atau daftar untuk mengedit.
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Menu Admin"
        className="lg:hidden fixed left-3 right-3 bottom-3 z-40 bg-white/98 border border-[#E3E8E4] rounded-[26px] shadow-[0_12px_40px_rgba(14,31,26,0.16)] grid grid-cols-5 p-1.5 max-w-[560px] mx-auto"
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`grid justify-items-center gap-0.5 py-2 rounded-[20px] font-bold text-[11px] cursor-pointer transition-colors ${
                active ? 'bg-[#0B2B24] text-white' : 'text-[#66746E]'
              }`}
            >
              {t.icon}
              <span>{t.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
