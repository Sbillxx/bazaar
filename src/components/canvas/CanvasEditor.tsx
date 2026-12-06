'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Stage, Layer, Rect, Text, Group, Transformer, Image as KonvaImage } from 'react-konva';
import { useBoothStore, Booth } from '../../store/boothStore';
import { hexToRgba } from '../ui/ColorPicker';

interface CanvasEditorProps {
  onBoothSelect: (booth: Booth) => void;
  localBooths: Booth[];
  setLocalBooths: React.Dispatch<React.SetStateAction<Booth[]>>;
}

export default function CanvasEditor({ onBoothSelect, localBooths, setLocalBooths }: CanvasEditorProps) {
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
  const [stageWidth, setStageWidth] = useState(1000);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const transformerRef = useRef<any>(null);

  // Keep canvas stage width responsive to container using ResizeObserver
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

  // Handle Konva transformer attachment to selected booth node
  useEffect(() => {
    if (transformerRef.current) {
      const stage = stageRef.current;
      if (stage && selectedBoothId) {
        const selectedNode = stage.findOne('#node-' + selectedBoothId);
        if (selectedNode) {
          transformerRef.current.nodes([selectedNode]);
          transformerRef.current.forceUpdate();
          transformerRef.current.getLayer()?.batchDraw();
          return;
        }
      }
      // Detach if no selection
      transformerRef.current.nodes([]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [selectedBoothId, localBooths]);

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
      setCanvasTransform(scale, e.target.x(), e.target.y());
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
      className="relative w-full h-[540px] sm:h-[580px] rounded-[20px] bg-[#E9EEEA] border border-[#E3E8E4] overflow-hidden select-none cursor-grab active:cursor-grabbing"
    >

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
          // If clicked empty canvas space, deselect active node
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
              onClick={() => setSelectedBoothId(null)}
              onTap={() => setSelectedBoothId(null)}
            />
          ) : (
            <Group
              onClick={() => setSelectedBoothId(null)}
              onTap={() => setSelectedBoothId(null)}
            >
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
            const isSelected = selectedBoothId === booth.id;
            const isTable = booth.assetType === 'table';
            const fill = getBoothColor(booth);
            const stroke = getBoothStroke(booth);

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
                onMouseDown={(e) => {
                  e.cancelBubble = true;
                  setSelectedBoothId(booth.id);
                  onBoothSelect(booth);
                }}
                onDragStart={(e) => {
                  e.cancelBubble = true;
                  setSelectedBoothId(booth.id);
                  onBoothSelect(booth);
                }}
                onDragEnd={(e) => handleBoothDragEnd(e, booth.id)}
                onTransformEnd={(e) => handleBoothTransformEnd(e, booth.id)}
                onClick={(e) => {
                  e.cancelBubble = true;
                  setSelectedBoothId(booth.id);
                  onBoothSelect(booth);
                }}
                onTap={(e) => {
                  e.cancelBubble = true;
                  setSelectedBoothId(booth.id);
                  onBoothSelect(booth);
                }}
              >
                {/* Booth / Meja Body rectangle */}
                <Rect
                  width={booth.width}
                  height={booth.height}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  dash={isTable ? [6, 3] : undefined}
                  cornerRadius={isTable ? 8 : 4}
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
