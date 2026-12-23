import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ElectionMode, MapLayerMode } from '../../types/election';

interface UseMapPanZoomOptions {
  zoomedProvinceId: string | null;
  mapLayer: MapLayerMode;
  electionMode: ElectionMode;
  onReset?: () => void;
  onLeave?: () => void;
}

export function useMapPanZoom({
  zoomedProvinceId,
  mapLayer,
  electionMode,
  onReset,
  onLeave,
}: UseMapPanZoomOptions) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const lastInputTouchRef = useRef(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const panAnchorRef = useRef<{
    x: number;
    y: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);

  const onResetRef = useRef(onReset);
  onResetRef.current = onReset;

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    onResetRef.current?.();
  }, [zoomedProvinceId, mapLayer, electionMode]);

  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(6, Number((z * 1.35).toFixed(2))));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(1, Number((z / 1.35).toFixed(2))));
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handlePointerLeave = useCallback(() => {
    onLeave?.();
    setIsDragging(false);
  }, [onLeave]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      lastInputTouchRef.current = e.pointerType === 'touch';
      if (e.pointerType !== 'touch' && e.button !== 0) return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchStartRef.current = { dist: Math.max(1, dist), zoom };
        panAnchorRef.current = null;
        setIsDragging(false);
        return;
      }
      if (e.pointerType !== 'touch' || zoom > 1) {
        panAnchorRef.current = {
          x: e.clientX,
          y: e.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
          moved: false,
        };
      }
    },
    [zoom, pan.x, pan.y]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.min(
        6,
        Math.max(
          1,
          Number((pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)).toFixed(2))
        )
      );
      setZoom(nextZoom);
      if (nextZoom <= 1.02) setPan({ x: 0, y: 0 });
      return;
    }
    const anchor = panAnchorRef.current;
    if (anchor && activePointersRef.current.size === 1) {
      const dx = e.clientX - anchor.x;
      const dy = e.clientY - anchor.y;
      if (!anchor.moved && Math.hypot(dx, dy) > 5) {
        anchor.moved = true;
        setIsDragging(true);
      }
      if (anchor.moved) {
        setPan({ x: anchor.startPanX + dx, y: anchor.startPanY + dy });
      }
    }
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchStartRef.current = null;
    if (activePointersRef.current.size === 0) {
      panAnchorRef.current = null;
      setTimeout(() => setIsDragging(false), 0);
    }
  }, []);

  const handlePointerCancel = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    pinchStartRef.current = null;
    panAnchorRef.current = null;
    setIsDragging(false);
  }, []);

  return {
    zoom,
    pan,
    isDragging,
    lastInputTouchRef,
    zoomIn,
    zoomOut,
    resetView,
    pointerHandlers: {
      onPointerLeave: handlePointerLeave,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
    },
  };
}
