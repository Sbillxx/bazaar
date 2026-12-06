'use client';

import React from 'react';
import { useBoothStore } from '../../store/boothStore';

export default function MiniMap() {
  const { booths, layout, scale, panX, panY } = useBoothStore();

  if (!layout) return null;

  const miniWidth = 168;
  const ratio = layout.imgHeight / layout.imgWidth;
  const miniHeight = miniWidth * ratio;
  const mapScale = miniWidth / layout.imgWidth;

  const screenWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const screenHeight = typeof window !== 'undefined' ? window.innerHeight - 200 : 600;

  const viewWidth = (screenWidth / scale) * mapScale;
  const viewHeight = (screenHeight / scale) * mapScale;
  const viewX = (-panX / scale) * mapScale;
  const viewY = (-panY / scale) * mapScale;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return 'bg-white border-[#8FA098]';
      case 'pending':
        return 'bg-[#FFE9A8] border-[#E3B52B]';
      case 'dp':
        return 'bg-[#BFDDFB] border-[#3B86D6]';
      case 'lunas':
      case 'booked':
      case 'sold':
        return 'bg-[#BDEBD6] border-[#10B981]';
      default:
        return 'bg-[#C9CDCB] border-[#8D9591]';
    }
  };

  return (
    <div className="absolute top-3.5 left-3.5 z-20 hidden md:block bg-white/95 border border-[#E3E8E4] backdrop-blur-md rounded-[18px] p-2.5 shadow-[0_6px_16px_rgba(14,31,26,0.12)] select-none">
      <span className="text-[10px] text-[#66746E] font-extrabold uppercase tracking-wider block mb-1.5">
        Peta Mini
      </span>

      <div
        className="relative border border-[#D8E2DC] rounded-xl overflow-hidden bg-[#EEF3EF]"
        style={{ width: `${miniWidth}px`, height: `${miniHeight}px` }}
      >
        {booths.map((booth) => {
          const x = booth.x * mapScale;
          const y = booth.y * mapScale;
          const w = booth.width * mapScale;
          const h = booth.height * mapScale;
          const useCustomColor = booth.assetType === 'table' && booth.color;

          return (
            <div
              key={booth.id}
              className={`absolute rounded-[2px] border ${
                useCustomColor ? 'border-black/20' : getStatusColor(booth.status)
              }`}
              style={{
                left: `${x}px`,
                top: `${y}px`,
                width: `${w}px`,
                height: `${h}px`,
                transform: `rotate(${booth.rotation}deg)`,
                backgroundColor: useCustomColor ? `${booth.color}99` : undefined,
              }}
            />
          );
        })}

        <div
          className="absolute border-2 border-[#0B2B24] bg-[#10B981]/10 transition-all duration-75 pointer-events-none rounded"
          style={{
            left: `${Math.max(0, Math.min(viewX, miniWidth))}px`,
            top: `${Math.max(0, Math.min(viewY, miniHeight))}px`,
            width: `${Math.min(viewWidth, miniWidth)}px`,
            height: `${Math.min(viewHeight, miniHeight)}px`,
          }}
        />
      </div>
    </div>
  );
}
