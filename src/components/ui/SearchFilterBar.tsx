'use client';

import React from 'react';
import { useBoothStore } from '../../store/boothStore';
import { Search, Tag } from 'lucide-react';

export default function SearchFilterBar() {
  const {
    booths,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    filterCategory,
    setFilterCategory,
  } = useBoothStore();

  const categories = React.useMemo(() => {
    const allCats = booths.map((b) => b.category).filter(Boolean);
    return ['all', ...Array.from(new Set(allCats))];
  }, [booths]);

  const counts = React.useMemo(() => {
    const c = {
      all: booths.length,
      available: 0,
      pending: 0,
      lunas: 0,
    };
    booths.forEach((b) => {
      if (b.status === 'available') c.available++;
      else if (b.status === 'pending' || b.status === 'dp') c.pending++;
      else if (['lunas', 'booked', 'sold'].includes(b.status)) c.lunas++;
    });
    return c;
  }, [booths]);

  const chips = [
    { key: 'all', label: 'Semua', count: counts.all, dot: '#0E1F1A' },
    { key: 'available', label: 'Tersedia', count: counts.available, dot: '#FFFFFF' },
    { key: 'pending', label: 'Pending', count: counts.pending, dot: '#E3B52B' },
    { key: 'lunas', label: 'Terisi', count: counts.lunas, dot: '#10B981' },
  ];

  return (
    <div className="flex flex-col gap-3 mb-4">
      {/* Search + Category row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative sm:col-span-2">
          <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#66746E]">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="search"
            placeholder="Cari nomor, kategori, atau nama stand..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[48px] bg-white border-[1.5px] border-[#E3E8E4] text-[#0E1F1A] placeholder-[#66746E] rounded-[14px] pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-[#10B981] focus:shadow-[0_0_0_4px_rgba(16,185,129,0.18)]"
          />
        </div>

        <div className="relative">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#66746E]">
            <Tag className="h-4 w-4" />
          </span>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full min-h-[48px] bg-white border-[1.5px] border-[#E3E8E4] text-[#0E1F1A] rounded-[14px] pl-10 pr-4 text-sm font-semibold focus:outline-none focus:border-[#10B981] cursor-pointer"
          >
            <option value="all">Semua Kategori</option>
            {categories
              .filter((c) => c !== 'all')
              .map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Horizontal Filter Chips matching v3 */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {chips.map((ch) => {
          const active = filterStatus === ch.key;
          return (
            <button
              key={ch.key}
              type="button"
              onClick={() => setFilterStatus(ch.key)}
              aria-pressed={active}
              className={`flex-none inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-full border-[1.5px] text-[13px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B2B24] text-white border-[#0B2B24]'
                  : 'bg-white text-[#0E1F1A] border-[#E3E8E4] hover:border-[#c6d0c9]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: ch.dot }}
              />
              <span>{ch.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                  active ? 'bg-white/20 text-white' : 'bg-[#EEF2EF] text-[#0E1F1A]'
                }`}
              >
                {ch.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
