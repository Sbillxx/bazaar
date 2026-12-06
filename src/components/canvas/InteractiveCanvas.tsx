'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Stage, Layer, Rect, Text, Group, Image as KonvaImage } from 'react-konva';
import { useBoothStore, Booth } from '../../store/boothStore';
import { hexToRgba } from '../ui/ColorPicker';

interface InteractiveCanvasProps {
  onBoothSelect: (booth: Booth) => void;
  currentUserId?: string | null;
}

export default function InteractiveCanvas({ onBoothSelect, currentUserId }: InteractiveCanvasProps) {
  const {
    booths,
    layout,
    scale,
    panX,
    panY,
    setCanvasTransform,
    hoveredBoothId,
    setHoveredBoothId,
    selectedBoothId,
    setSelectedBoothId,
    searchQuery,
    filterStatus,
    filterCategory,
    minPrice,
    maxPrice,
  } = useBoothStore();

  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [stageWidth, setStageWidth] = useState(1000);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setStageWidth(el.clientWidth);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    window.addEventListener('resize', updateWidth);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, []);

  useEffect(() => {
    if (layout?.imageUrl && layout.imageUrl !== '/uploads/default-blueprint.png') {
      const img = new window.Image();
      img.onload = () => {
        setBgImage(img);
        if (stageRef.current) {
          stageRef.current.batchDraw();
        }
      };
      img.onerror = (e) => {
        console.error('Failed to load blueprint image in visitor canvas:', layout.imageUrl, e);
      };
      if (layout.imageUrl.startsWith('data:') || layout.imageUrl.startsWith('http')) {
        img.src = layout.imageUrl;
      } else {
        const srcUrl = layout.imageUrl.startsWith('/') ? layout.imageUrl : `/${layout.imageUrl}`;
        img.src = `${srcUrl}?t=${new Date(layout.updatedAt || Date.now()).getTime()}`;
      }
    } else {
      setBgImage(null);
    }
  }, [layout?.imageUrl, layout?.updatedAt]);

  const handleWheel = (e: any) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const scaleBy = 1.15;
    const newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const boundedScale = Math.max(0.3, Math.min(newScale, 4.0));

    const newPos = {
      x: pointer.x - mousePointTo.x * boundedScale,
      y: pointer.y - mousePointTo.y * boundedScale,
    };

    setCanvasTransform(boundedScale, newPos.x, newPos.y);
  };

  const handleDragEnd = (e: any) => {
    if (e.target === stageRef.current) {
      setCanvasTransform(scale, e.target.x(), e.target.y());
    }
  };

  // Fresh theme light-mode status colors matching dashboard-tenant-v3.html
  const getBoothTheme = (booth: Booth, isSelected: boolean) => {
    const isTable = booth.assetType === 'table';
    const tableHex = booth.color || '#78350f';

    if (isTable) {
      return {
        fill: hexToRgba(tableHex, 0.25),
        stroke: tableHex,
        strokeWidth: isSelected ? 3.5 : 2,
        textColor: '#0E1F1A',
        subTextColor: '#4A5A53',
      };
    }

    const base = {
      fill: '#FFFFFF',
      stroke: '#8FA098',
      strokeWidth: isSelected ? 3.5 : 2,
      textColor: '#0E1F1A',
      subTextColor: '#4A5A53',
    };

    switch (booth.status) {
      case 'pending':
      case 'dp':
        base.fill = '#FFE9A8';
        base.stroke = '#E3B52B';
        break;
      case 'lunas':
      case 'booked':
      case 'sold':
        base.fill = '#BDEBD6';
        base.stroke = '#10B981';
        break;
      case 'disabled':
        base.fill = '#C9CDCB';
        base.stroke = '#8D9591';
        base.textColor = '#5b5a52';
        break;
    }

    if (isSelected) {
      base.strokeWidth = 3.5;
    }

    return base;
  };

  const filteredBooths = booths.filter((booth) => {
    const matchesSearch =
      booth.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booth.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (booth.ownerName || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'pending' && (booth.status === 'pending' || booth.status === 'dp')) ||
      (filterStatus === 'lunas' && ['lunas', 'booked', 'sold'].includes(booth.status)) ||
      booth.status === filterStatus;

    const matchesCategory = filterCategory === 'all' || booth.category === filterCategory;
    const matchesPrice = booth.price >= minPrice && booth.price <= maxPrice;

    return matchesSearch && matchesStatus && matchesCategory && matchesPrice;
  });

  const activeHoveredBooth = booths.find((b) => b.id === hoveredBoothId);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[540px] sm:h-[600px] rounded-[26px] bg-[#EEF3EF] border border-[#E3E8E4] shadow-[0_1px_2px_rgba(14,31,26,.04),0_8px_24px_rgba(14,31,26,.06)] overflow-hidden select-none cursor-grab active:cursor-grabbing"
    >
      {/* LIVE indicator pill */}
      <div className="absolute right-3.5 top-3.5 z-20 bg-white/95 px-3 py-1.5 rounded-full font-extrabold text-[11px] tracking-wider flex items-center gap-2 shadow-[0_6px_16px_rgba(14,31,26,0.12)] text-[#0E1F1A]">
        <span className="live-dot" />
        LIVE
      </div>

      <Stage
        ref={stageRef}
        width={stageWidth}
        height={600}
        scaleX={scale}
        scaleY={scale}
        x={panX}
        y={panY}
        draggable={true}
        onWheel={handleWheel}
        onDragEnd={handleDragEnd}
        onClick={(e) => {
          if (e.target === stageRef.current) {
            setSelectedBoothId(null);
          }
        }}
      >
        {/* Layer 1: Blueprint Floor Plan Image */}
        <Layer>
          {bgImage ? (
            <KonvaImage
              image={bgImage}
              width={layout?.imgWidth || 1200}
              height={layout?.imgHeight || 800}
              opacity={0.9}
            />
          ) : (
            <Group>
              <Rect
                width={layout?.imgWidth || 1200}
                height={layout?.imgHeight || 800}
                fill="#EEF3EF"
                stroke="#C3D1C8"
                strokeWidth={3}
                dash={[10, 8]}
                cornerRadius={24}
              />
              <Text
                text="Denah visual siap digunakan. Unggah background denah di Panel Admin bila diperlukan."
                x={40}
                y={28}
                fill="#66746E"
                fontSize={14}
                fontStyle="italic"
              />
            </Group>
          )}
        </Layer>

        {/* Layer 2: Visual Booth Objects */}
        <Layer>
          {filteredBooths.map((booth) => {
            const isSelected = selectedBoothId === booth.id;
            const isTable = booth.assetType === 'table';
            const isOwned = Boolean(currentUserId && booth.ownerId === currentUserId);
            const theme = getBoothTheme(booth, isSelected);

            return (
              <Group
                key={booth.id}
                x={booth.x}
                y={booth.y}
                width={booth.width}
                height={booth.height}
                rotation={booth.rotation}
                onClick={(e) => {
                  e.cancelBubble = true;
                  if (booth.status !== 'disabled' && !isTable) {
                    setSelectedBoothId(booth.id);
                    onBoothSelect(booth);
                  }
                }}
                onTap={(e) => {
                  e.cancelBubble = true;
                  if (booth.status !== 'disabled' && !isTable) {
                    setSelectedBoothId(booth.id);
                    onBoothSelect(booth);
                  }
                }}
                onMouseEnter={() => {
                  if (booth.status !== 'disabled') {
                    setHoveredBoothId(booth.id);
                    const stage = stageRef.current;
                    if (stage) {
                      const clientPos = stage.getPointerPosition();
                      if (clientPos) {
                        setTooltipPos({
                          x: clientPos.x + 15,
                          y: clientPos.y + 15,
                        });
                      }
                    }
                  }
                }}
                onMouseMove={() => {
                  const stage = stageRef.current;
                  if (stage && hoveredBoothId === booth.id) {
                    const clientPos = stage.getPointerPosition();
                    if (clientPos) {
                      setTooltipPos({
                        x: clientPos.x + 15,
                        y: clientPos.y + 15,
                      });
                    }
                  }
                }}
                onMouseLeave={() => {
                  setHoveredBoothId(null);
                }}
                style={{ cursor: booth.status === 'disabled' || isTable ? 'default' : 'pointer' }}
              >
                {/* Coral highlight outline if owned by logged-in tenant */}
                {isOwned && (
                  <Group>
                    <Rect
                      x={-5}
                      y={-5}
                      width={booth.width + 10}
                      height={booth.height + 10}
                      cornerRadius={14}
                      stroke="#FF7A59"
                      strokeWidth={3.5}
                    />
                    <Rect
                      x={booth.width / 2 - 22}
                      y={-24}
                      width={44}
                      height={18}
                      cornerRadius={9}
                      fill="#FF7A59"
                    />
                    <Text
                      text="ANDA"
                      x={booth.width / 2 - 22}
                      y={-21}
                      width={44}
                      align="center"
                      fill="#FFFFFF"
                      fontSize={9}
                      fontStyle="bold"
                    />
                  </Group>
                )}

                <Rect
                  width={booth.width}
                  height={booth.height}
                  fill={theme.fill}
                  stroke={theme.stroke}
                  strokeWidth={theme.strokeWidth}
                  dash={booth.status === 'available' || isTable ? [6, 4] : undefined}
                  cornerRadius={isTable ? 8 : 12}
                  shadowBlur={isSelected ? 10 : 2}
                  shadowColor="rgba(14,31,26,0.22)"
                  shadowOpacity={0.35}
                />

                <Text
                  text={booth.name}
                  width={booth.width}
                  height={booth.height - (booth.height > 40 ? 12 : 0)}
                  align="center"
                  verticalAlign="middle"
                  fill={theme.textColor}
                  fontSize={isTable ? 10 : 13}
                  fontStyle="bold"
                  wrap="char"
                />

                {booth.height > 36 && (
                  <Text
                    text={
                      isTable && booth.price === 0
                        ? 'MEJA'
                        : `Rp ${(booth.price / 1000).toFixed(0)}k`
                    }
                    width={booth.width}
                    y={booth.height - 16}
                    align="center"
                    fill={theme.subTextColor}
                    fontSize={8.5}
                    fontStyle="bold"
                  />
                )}
              </Group>
            );
          })}
        </Layer>
      </Stage>

      {/* Bottom center hint pill */}
      <div className="hidden sm:block absolute left-1/2 bottom-4 -translate-x-1/2 z-10 pointer-events-none bg-[#0E1F1A]/85 text-white text-xs font-semibold px-4 py-2 rounded-full">
        Geser &amp; scroll untuk zoom &middot; ketuk stand untuk detail
      </div>

      {/* Hover Tooltip */}
      {activeHoveredBooth && hoveredBoothId && (
        <div
          className="absolute z-30 pointer-events-none p-3.5 rounded-2xl bg-white border border-[#E3E8E4] text-xs shadow-xl text-[#0E1F1A] w-48"
          style={{
            left: `${Math.max(10, Math.min(tooltipPos.x, stageWidth - 200))}px`,
            top: `${Math.max(10, Math.min(tooltipPos.y, 480))}px`,
          }}
        >
          <div className="font-extrabold text-[#0E1F1A] text-sm">{activeHoveredBooth.name}</div>
          <div className="text-[11px] text-[#66746E] font-semibold mb-2">
            {activeHoveredBooth.category}
          </div>

          <div className="flex justify-between mb-1">
            <span className="text-[#66746E]">Harga:</span>
            <span className="font-bold text-[#0B8F63]">
              Rp {activeHoveredBooth.price.toLocaleString('id-ID')}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-[#66746E]">Status:</span>
            <span className="font-bold text-[#0E1F1A]">
              {activeHoveredBooth.assetType === 'table'
                ? 'Aset Meja'
                : activeHoveredBooth.status === 'available'
                  ? 'Tersedia'
                  : activeHoveredBooth.status === 'pending'
                    ? 'Pending'
                    : activeHoveredBooth.status === 'dp'
                      ? 'DP'
                      : 'Terisi'}
            </span>
          </div>

          {activeHoveredBooth.ownerName && (
            <div className="border-t border-[#E3E8E4] mt-2 pt-1.5 text-[11px] text-[#66746E]">
              Penyewa: <span className="font-bold text-[#0E1F1A]">{activeHoveredBooth.ownerName}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
