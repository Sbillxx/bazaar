'use client';

import React, { useEffect, useState, useRef } from 'react';
import Konva from 'konva';
import { Stage, Layer, Rect, Text, Group, Transformer, Image as KonvaImage } from 'react-konva';
import { useBoothStore, Booth } from '../../store/boothStore';
import { hexToRgba } from '../ui/ColorPicker';

interface CanvasEditorProps {
  onBoothSelect: (booth: Booth, isMulti?: boolean) => void;
  onClearSelection?: () => void;
  selectedBoothIds?: string[];
  localBooths: Booth[];
  setLocalBooths: React.Dispatch<React.SetStateAction<Booth[]>>;
}

export default function CanvasEditor({
  onBoothSelect,
  onClearSelection,
  selectedBoothIds = [],
  localBooths,
  setLocalBooths,
}: CanvasEditorProps) {
  const {
    layout,
    scale,
    panX,
    panY,
    setCanvasTransform,
    selectedBoothId,
    setSelectedBoothId,
  } = useBoothStore();

  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 1000, height: 600 });
  const stageWidth = stageSize.width;
  const stageHeight = stageSize.height;
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const transformerRef = useRef<any>(null);
  const lastTouchDistRef = useRef<number | null>(null);
  const lastTouchCenterRef = useRef<{ x: number; y: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const hasAutoFittedRef = useRef(false);

  useEffect(() => {
    Konva.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  }, []);

  // Auto-fit full map on mobile / narrow screens on first layout load
  useEffect(() => {
    if (hasAutoFittedRef.current || !layout?.imgWidth || !layout?.imgHeight || stageWidth <= 0) return;
    if (scale === 1 && panX === 0 && panY === 0 && stageWidth < layout.imgWidth) {
      const fitScale = Math.max(
        0.3,
        Math.min((stageWidth - 16) / layout.imgWidth, (stageHeight - 16) / layout.imgHeight, 1)
      );
      const centeredX = Math.round((stageWidth - layout.imgWidth * fitScale) / 2);
      const centeredY = Math.round((stageHeight - layout.imgHeight * fitScale) / 2);
      hasAutoFittedRef.current = true;
      setCanvasTransform(fitScale, centeredX, centeredY);
    } else if (stageWidth >= layout.imgWidth) {
      hasAutoFittedRef.current = true;
    }
  }, [layout?.imgWidth, layout?.imgHeight, stageWidth, stageHeight, scale, panX, panY, setCanvasTransform]);

  // Keep canvas stage responsive to container using ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setStageSize({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Sync background blueprint image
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
        console.error('Failed to load layout image:', layout.imageUrl, e);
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

  // Handle Konva transformer attachment to selected booth node (only on single selection)
  useEffect(() => {
    if (transformerRef.current) {
      const stage = stageRef.current;
      const isSingleSelection =
        selectedBoothIds.length <= 1 && Boolean(selectedBoothId);
      if (stage && isSingleSelection && selectedBoothId) {
        const selectedNode = stage.findOne('#node-' + selectedBoothId);
        if (selectedNode) {
          transformerRef.current.nodes([selectedNode]);
          transformerRef.current.forceUpdate();
          transformerRef.current.getLayer()?.batchDraw();
          return;
        }
      }
      // Detach if no selection or multi-selection
      transformerRef.current.nodes([]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [selectedBoothId, selectedBoothIds, localBooths]);

  // Stage Mousewheel Zoom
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

  // Stage Drag
  const handleDragEnd = (e: any) => {
    if (e.target === stageRef.current) {
      setCanvasTransform(stageRef.current.scaleX(), e.target.x(), e.target.y());
    }
  };

  const handleTouchStart = (e: any) => {
    const touches = e.evt.touches;
    const stage = stageRef.current;
    if (!stage || !touches) return;

    if (touches.length === 2) {
      e.evt.preventDefault();
      stage.stopDrag();
      stage.draggable(false);
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      lastTouchDistRef.current = Math.hypot(dx, dy);
      const rect = stage.container().getBoundingClientRect();
      lastTouchCenterRef.current = {
        x: (touches[0].clientX + touches[1].clientX) / 2 - rect.left,
        y: (touches[0].clientY + touches[1].clientY) / 2 - rect.top,
      };
    }
  };

  const handleTouchMove = (e: any) => {
    const touches = e.evt.touches;
    const stage = stageRef.current;
    if (!stage || !touches || touches.length !== 2) return;

    e.evt.preventDefault();
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    const rect = stage.container().getBoundingClientRect();
    const center = {
      x: (touches[0].clientX + touches[1].clientX) / 2 - rect.left,
      y: (touches[0].clientY + touches[1].clientY) / 2 - rect.top,
    };

    if (!lastTouchDistRef.current || !lastTouchCenterRef.current) {
      lastTouchDistRef.current = dist;
      lastTouchCenterRef.current = center;
      return;
    }

    const oldScale = stage.scaleX();
    const pointTo = {
      x: (center.x - stage.x()) / oldScale,
      y: (center.y - stage.y()) / oldScale,
    };

    const newScale = Math.max(0.3, Math.min(oldScale * (dist / lastTouchDistRef.current), 4.0));
    const dxCenter = center.x - lastTouchCenterRef.current.x;
    const dyCenter = center.y - lastTouchCenterRef.current.y;

    const newPos = {
      x: center.x - pointTo.x * newScale + dxCenter,
      y: center.y - pointTo.y * newScale + dyCenter,
    };

    lastTouchDistRef.current = dist;
    lastTouchCenterRef.current = center;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      stage.scale({ x: newScale, y: newScale });
      stage.position(newPos);
      stage.batchDraw();
    });
  };

  const handleTouchEnd = () => {
    const stage = stageRef.current;
    if (!stage) return;
    if (lastTouchDistRef.current !== null) {
      lastTouchDistRef.current = null;
      lastTouchCenterRef.current = null;
      stage.draggable(true);
      setCanvasTransform(stage.scaleX(), stage.x(), stage.y());
    }
  };

  // Dragging a specific booth shape
  const handleBoothDragEnd = (e: any, id: string) => {
    e.cancelBubble = true;
    const node = e.target;
    setLocalBooths((prev) =>
      prev.map((b) => (b.id === id ? { ...b, x: Math.round(node.x()), y: Math.round(node.y()) } : b))
    );
  };

  // Resizing/rotating a specific booth via Transformer handles
  const handleBoothTransformEnd = (e: any, id: string) => {
    const node = e.target;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    // Reset scales to 1.0 to avoid scaling distortions in Konva
    node.scaleX(1);
    node.scaleY(1);

    const updatedWidth = Math.max(20, Math.round(node.width() * scaleX));
    const updatedHeight = Math.max(20, Math.round(node.height() * scaleY));
    const updatedRotation = Math.round(node.rotation());

    setLocalBooths((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
            ...b,
            x: Math.round(node.x()),
            y: Math.round(node.y()),
            width: updatedWidth,
            height: updatedHeight,
            rotation: updatedRotation,
          }
          : b
      )
    );
  };

  // Fresh theme Admin Canvas colors
  const getBoothColor = (booth: Booth) => {
    const customHex = booth.color || (booth.assetType === 'table' ? '#78350f' : '#10b981');
    if (booth.assetType === 'table') {
      return hexToRgba(customHex, 0.35);
    }
    switch (booth.status) {
      case 'pending':
        return '#FFE9A8';
      case 'dp':
        return '#BFDDFB';
      case 'lunas':
      case 'booked':
      case 'sold':
        return '#BDEBD6';
      case 'disabled':
        return '#C9CDCB';
      default:
        return hexToRgba(customHex, 0.25);
    }
  };

  const getBoothStroke = (booth: Booth) => {
    const customHex = booth.color || (booth.assetType === 'table' ? '#78350f' : '#10b981');
    if (booth.assetType === 'table') {
      return customHex;
    }
    switch (booth.status) {
      case 'pending':
        return '#E3B52B';
      case 'dp':
        return '#3B86D6';
      case 'lunas':
      case 'booked':
      case 'sold':
        return '#10B981';
      case 'disabled':
        return '#8D9591';
      default:
        return customHex;
    }
  };

  return (
    <div
      ref={containerRef}
      style={{ touchAction: 'none' }}
      className="relative w-full h-[430px] sm:h-[580px] rounded-[20px] bg-[#E9EEEA] border border-[#E3E8E4] overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
    >

      <Stage
        ref={stageRef}
        width={stageWidth}
        height={stageHeight}
        scaleX={scale}
        scaleY={scale}
        x={panX}
        y={panY}
        draggable={true}
        onWheel={handleWheel}
        onDragEnd={handleDragEnd}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={(e) => {
          // If clicked empty canvas space, deselect active nodes
          if (e.target === stageRef.current) {
            setSelectedBoothId(null);
            onClearSelection?.();
          }
        }}
        onTap={(e) => {
          if (e.target === stageRef.current) {
            setSelectedBoothId(null);
            onClearSelection?.();
          }
        }}
      >
        {/* Layer 1: Blueprint Floor Plan Image */}
        <Layer listening={false}>
          {bgImage ? (
            <KonvaImage
              image={bgImage}
              width={layout?.imgWidth || 1200}
              height={layout?.imgHeight || 800}
              opacity={0.92}
              perfectDrawEnabled={false}
            />
          ) : (
            <Group>
              <Rect
                width={layout?.imgWidth || 1200}
                height={layout?.imgHeight || 800}
                fill="#FFFFFF"
                stroke="#C3D1C8"
                strokeWidth={3}
                dash={[10, 8]}
                cornerRadius={18}
              />
              <Text
                text="Blueprint Background Belum Diunggah. Gunakan Upload Denah Event di sebelah kanan untuk mengunggah gambar denah."
                x={40}
                y={30}
                fill="#66746E"
                fontSize={14}
                fontStyle="italic"
              />
            </Group>
          )}
        </Layer>

        {/* Layer 2: Visual Booth Objects */}
        <Layer>
          {localBooths.map((booth) => {
            const isSelected = selectedBoothIds.includes(booth.id) || selectedBoothId === booth.id;
            const isMultiSelected = selectedBoothIds.length > 1 && selectedBoothIds.includes(booth.id);
            const isTable = booth.assetType === 'table';
            const fill = getBoothColor(booth);
            const stroke = isMultiSelected ? '#0284C7' : getBoothStroke(booth);

            return (
              <Group
                key={booth.id}
                id={'node-' + booth.id}
                x={booth.x}
                y={booth.y}
                width={booth.width}
                height={booth.height}
                rotation={booth.rotation}
                draggable={true}
                onDragStart={(e) => {
                  e.cancelBubble = true;
                  if (!selectedBoothIds.includes(booth.id)) {
                    setSelectedBoothId(booth.id);
                    onBoothSelect(booth, false);
                  }
                }}
                onDragEnd={(e) => handleBoothDragEnd(e, booth.id)}
                onTransformEnd={(e) => handleBoothTransformEnd(e, booth.id)}
                onClick={(e) => {
                  e.cancelBubble = true;
                  const isMulti = Boolean(e.evt?.ctrlKey || e.evt?.metaKey || e.evt?.shiftKey);
                  onBoothSelect(booth, isMulti);
                }}
                onTap={(e) => {
                  e.cancelBubble = true;
                  onBoothSelect(booth, false);
                }}
              >
                {/* Booth / Meja Body rectangle */}
                <Rect
                  width={booth.width}
                  height={booth.height}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 3 : 1.5}
                  dash={isTable ? [6, 3] : undefined}
                  cornerRadius={isTable ? 8 : 4}
                  perfectDrawEnabled={false}
                />

                {isTable && booth.width > 24 && booth.height > 20 && (
                  <Rect
                    x={5}
                    y={5}
                    width={booth.width - 10}
                    height={booth.height - 10}
                    stroke={stroke}
                    strokeWidth={0.8}
                    opacity={0.5}
                    cornerRadius={5}
                    listening={false}
                    perfectDrawEnabled={false}
                  />
                )}

                {/* Label text */}
                <Text
                  text={booth.name}
                  width={booth.width}
                  height={booth.height - (booth.height > 36 ? 12 : 0)}
                  align="center"
                  verticalAlign="middle"
                  fill="#0E1F1A"
                  fontSize={isTable ? 10 : 12}
                  fontStyle="bold"
                  wrap="char"
                  listening={false}
                  perfectDrawEnabled={false}
                />

                {/* Price or Table Tag overlay */}
                {booth.height > 34 && (
                  <Text
                    text={isTable && booth.price === 0 ? 'MEJA' : `Rp ${(booth.price / 1000).toFixed(0)}k`}
                    width={booth.width}
                    y={booth.height - 16}
                    align="center"
                    fill="#4A5A53"
                    fontSize={8}
                    fontStyle="bold"
                    listening={false}
                    perfectDrawEnabled={false}
                  />
                )}
              </Group>
            );
          })}

          {/* Konva Transformer editor overlay handler binding */}
          <Transformer
            ref={transformerRef}
            keepRatio={false}
            ignoreStroke={true}
            rotateAnchorOffset={28}
            borderStroke="#10b981"
            borderStrokeWidth={2}
            anchorStroke="#09090b"
            anchorFill="#10b981"
            anchorSize={9}
            anchorCornerRadius={2}
            boundBoxFunc={(oldBox, newBox) => {
              // Limit size bounds during resizing
              if (newBox.width < 20 || newBox.height < 20) {
                return oldBox;
              }
              return newBox;
            }}
            rotateEnabled={true}
            enabledAnchors={[
              'top-left',
              'top-right',
              'bottom-left',
              'bottom-right',
              'top-center',
              'bottom-center',
              'middle-left',
              'middle-right',
            ]}
          />
        </Layer>
      </Stage>

    </div>
  );
}
