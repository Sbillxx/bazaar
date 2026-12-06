'use client';

import React from 'react';
import { useBoothStore } from '../../store/boothStore';
import { ZoomIn, ZoomOut, Maximize } from 'lucide-react';

export default function ZoomControls() {
  const { scale, panX, panY, setCanvasTransform } = useBoothStore();

  const handleZoomIn = () => {
    const nextScale = Math.min(scale * 1.2, 4.0);
    setCanvasTransform(nextScale, panX, panY);
  };

  const handleZoomOut = () => {
    const nextScale = Math.max(scale / 1.2, 0.3);
    setCanvasTransform(nextScale, panX, panY);
  };

  const handleReset = () => {
    setCanvasTransform(1.0, 0, 0);
  };

  return (
    <div className="absolute left-3.5 bottom-3.5 z-20 flex items-center gap-1 bg-white/95 border border-[#E3E8E4] backdrop-blur-md rounded-[18px] p-1.5 shadow-[0_6px_16px_rgba(14,31,26,0.14)]">
      <button
        type="button"
        onClick={handleZoomIn}
        className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[#F4F6F3] text-[#0E1F1A] transition-colors cursor-pointer"
        title="Perbesar"
      >
        <ZoomIn className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={handleZoomOut}
        className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[#F4F6F3] text-[#0E1F1A] transition-colors cursor-pointer"
        title="Perkecil"
      >
        <ZoomOut className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={handleReset}
        className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[#F4F6F3] text-[#0E1F1A] transition-colors cursor-pointer border-l border-[#E3E8E4]"
        title="Reset Tampilan"
      >
        <Maximize className="h-4 w-4" />
      </button>

      <span className="text-[11px] text-[#66746E] font-extrabold px-2 pr-2.5 select-none tabular-nums">
        {Math.round(scale * 100)}%
      </span>
    </div>
  );
}
