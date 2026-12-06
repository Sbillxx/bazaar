'use client';

import React, { useState, useEffect } from 'react';
import { Pipette } from 'lucide-react';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  label?: string;
}

const PRESET_PALETTE = [
  '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#ef4444',
  '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#d97706',
  '#b45309', '#78350f', '#94a3b8', '#e2e8f0', '#ffffff', '#334155',
];

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return { r: 16, g: 185, b: 129 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n) || 0));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function ColorPicker({ value, onChange, label = 'Warna Aset' }: ColorPickerProps) {
  const safeHex = /^#[0-9A-Fa-f]{6}$/.test(value) ? value : '#10b981';
  const [hexInput, setHexInput] = useState(safeHex);
  const rgb = hexToRgb(safeHex);

  useEffect(() => {
    setHexInput(safeHex);
  }, [safeHex]);

  const handleHexChange = (val: string) => {
    setHexInput(val);
    const normalized = val.startsWith('#') ? val : `#${val}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(normalized)) {
      onChange(normalized.toLowerCase());
    }
  };

  const handleRgbChange = (channel: 'r' | 'g' | 'b', num: number) => {
    const next = { ...rgb, [channel]: num };
    onChange(rgbToHex(next.r, next.g, next.b));
  };

  return (
    <div className="flex flex-col gap-2 bg-[#FAFBFA] border border-[#E3E8E4] rounded-2xl p-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-[#2A3B35] font-bold flex items-center gap-1.5">
          <Pipette className="h-3.5 w-3.5 text-[#10B981]" />
          {label}
        </span>
        <span className="text-[11px] font-mono font-bold text-[#66746E] uppercase">{safeHex}</span>
      </div>

      {/* Native Color Picker + Hex Input */}
      <div className="grid grid-cols-[44px_1fr] gap-2 items-center">
        <label
          className="relative h-11 w-11 rounded-xl border border-[#E3E8E4] overflow-hidden cursor-pointer shadow-xs"
          style={{ backgroundColor: safeHex }}
          title="Klik untuk buka color picker lengkap"
        >
          <input
            type="color"
            value={safeHex}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </label>

        <input
          type="text"
          value={hexInput}
          onChange={(e) => handleHexChange(e.target.value)}
          placeholder="#10b981"
          maxLength={7}
          className="w-full h-11 bg-white border-[1.5px] border-[#E3E8E4] text-xs font-mono font-bold text-[#0E1F1A] rounded-xl px-3 focus:outline-none focus:border-[#10B981]"
        />
      </div>

      {/* RGB Inputs */}
      <div className="grid grid-cols-3 gap-1.5">
        {(['r', 'g', 'b'] as const).map((ch) => (
          <div key={ch} className="flex flex-col gap-0.5">
            <span className="text-[9px] text-[#66746E] font-bold uppercase pl-0.5">{ch.toUpperCase()}</span>
            <input
              type="number"
              min={0}
              max={255}
              value={rgb[ch]}
              onChange={(e) => handleRgbChange(ch, parseInt(e.target.value, 10) || 0)}
              className="w-full bg-white border border-[#E3E8E4] text-xs font-mono font-semibold text-[#0E1F1A] rounded-lg py-1.5 px-2 focus:outline-none focus:border-[#10B981]"
            />
          </div>
        ))}
      </div>

      {/* 24 Preset Swatches */}
      <div className="grid grid-cols-12 gap-1.5 pt-0.5">
        {PRESET_PALETTE.map((hex) => {
          const isSelected = hex.toLowerCase() === safeHex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex)}
              title={hex}
              className={`aspect-square rounded-[7px] border transition-transform cursor-pointer hover:scale-110 ${
                isSelected ? 'ring-2 ring-[#0B2B24] scale-110 border-[#0B2B24]' : 'border-black/15'
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
    </div>
  );
}
