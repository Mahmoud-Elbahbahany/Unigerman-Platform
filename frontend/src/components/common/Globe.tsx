import React, { useEffect, useRef } from 'react';

type GlobeProps = {
  className?: string;
  size?: number;
};

export const Globe: React.FC<GlobeProps> = ({ className = '', size = 240 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const stateRef = useRef({
    baseRotation: 0,
    rotation: 0,
    tilt: -0.05,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragStartRotation: 0,
    dragStartTilt: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
    if (!ctx) return;

    const context = ctx;
    let animationFrameId = 0;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    context.scale(dpr, dpr);

    const radius = size * 0.38;
    const centerX = size / 2;
    const centerY = size / 2;

    const nodes = [
      {
        id: 'cairo',
        name: 'Cairo (HQ)',
        lat: -14 * (Math.PI / 180),
        lon: 16 * (Math.PI / 180),
        color: '#E84A5B',
        isHQ: true,
        labelOffset: { x: 18, y: 18, align: 'left' as const },
      },
      {
        id: 'munich',
        name: 'Munich (TUM)',
        lat: 8 * (Math.PI / 180),
        lon: -8 * (Math.PI / 180),
        color: '#F28A32',
        isHQ: false,
        labelOffset: { x: -16, y: 16, align: 'right' as const },
      },
      {
        id: 'berlin',
        name: 'Berlin (TU)',
        lat: 28 * (Math.PI / 180),
        lon: 18 * (Math.PI / 180),
        color: '#FFD166',
        isHQ: false,
        labelOffset: { x: 18, y: -18, align: 'left' as const },
      },
      {
        id: 'frankfurt',
        name: 'Frankfurt',
        lat: 22 * (Math.PI / 180),
        lon: -24 * (Math.PI / 180),
        color: '#F28A32',
        isHQ: false,
        labelOffset: { x: -18, y: -16, align: 'right' as const },
      },
      {
        id: 'innsbruck',
        name: 'Innsbruck (MCI)',
        lat: 3 * (Math.PI / 180),
        lon: 10 * (Math.PI / 180),
        color: '#FF6B6B',
        isHQ: false,
        labelOffset: { x: 18, y: 6, align: 'left' as const },
      },
    ];

    const landmassPoints: { lat: number; lon: number }[] = [];
    const addLandmass = (
      latMin: number,
      latMax: number,
      lonMin: number,
      lonMax: number,
      density = 4.5,
      jitter = 0.8
    ) => {
      for (let lat = latMin; lat <= latMax; lat += density) {
        for (let lon = lonMin; lon <= lonMax; lon += density) {
          const jLat = lat + Math.sin(lat * 7 + lon * 5) * jitter;
          const jLon = lon + Math.cos(lat * 5 + lon * 7) * jitter;
          landmassPoints.push({
            lat: jLat * (Math.PI / 180),
            lon: jLon * (Math.PI / 180),
          });
        }
      }
    };

    addLandmass(-25, 0, -20, 36, 4.2, 0.8);
    addLandmass(0, 38, -35, 30, 4.0, 0.7);
    addLandmass(-10, 20, 25, 50, 4.5, 0.9);
    addLandmass(-30, 35, 60, 120, 5.5, 1.2);
    addLandmass(-35, 35, -120, -50, 5.5, 1.2);

    let pulseTime = 0;

    const project = (phi: number, lambda: number, rotation: number, tilt: number) => {
      const theta = lambda + rotation;
      const x = radius * Math.cos(phi) * Math.sin(theta);
      const y = -radius * Math.sin(phi);
      const z = radius * Math.cos(phi) * Math.cos(theta);
      const tiltedY = y * Math.cos(tilt) - z * Math.sin(tilt);
      const tiltedZ = y * Math.sin(tilt) + z * Math.cos(tilt);

      return {
        x: centerX + x,
        y: centerY + tiltedY,
        z: tiltedZ,
        visible: tiltedZ > -radius * 0.12,
        depthRatio: (tiltedZ + radius) / (2 * radius),
      };
    };

    const render = () => {
      if (!reducedMotion) {
        pulseTime += 0.022;
      }
      const state = stateRef.current;

      if (!state.isDragging && !reducedMotion) {
        state.rotation = state.baseRotation + Math.sin(pulseTime * 0.45) * 0.14;
        state.tilt = -0.06 + Math.cos(pulseTime * 0.35) * 0.04;
      }

      context.clearRect(0, 0, size, size);

      const atmGrad = context.createRadialGradient(
        centerX,
        centerY,
        radius * 0.75,
        centerX,
        centerY,
        radius * 1.3
      );
      atmGrad.addColorStop(0, 'rgba(232, 74, 91, 0.12)');
      atmGrad.addColorStop(0.5, 'rgba(242, 138, 50, 0.06)');
      atmGrad.addColorStop(1, 'rgba(20, 9, 36, 0)');
      context.fillStyle = atmGrad;
      context.beginPath();
      context.arc(centerX, centerY, radius * 1.3, 0, Math.PI * 2);
      context.fill();

      const sphereGrad = context.createRadialGradient(
        centerX - radius * 0.25,
        centerY - radius * 0.25,
        radius * 0.15,
        centerX,
        centerY,
        radius
      );
      sphereGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
      sphereGrad.addColorStop(0.55, 'rgba(36, 19, 63, 0.7)');
      sphereGrad.addColorStop(1, 'rgba(14, 6, 26, 0.96)');
      context.fillStyle = sphereGrad;
      context.beginPath();
      context.arc(centerX, centerY, radius, 0, Math.PI * 2);
      context.fill();

      context.beginPath();
      context.arc(centerX, centerY, radius, 0, Math.PI * 2);
      context.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      context.lineWidth = 1.2;
      context.stroke();

      context.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      context.lineWidth = 0.8;

      for (let latDeg = -60; latDeg <= 60; latDeg += 30) {
        const phi = latDeg * (Math.PI / 180);
        context.beginPath();
        let first = true;
        for (let lonDeg = 0; lonDeg <= 360; lonDeg += 8) {
          const lambda = lonDeg * (Math.PI / 180);
          const pt = project(phi, lambda, state.rotation, state.tilt);
          if (pt.visible) {
            if (first) {
              context.moveTo(pt.x, pt.y);
              first = false;
            } else {
              context.lineTo(pt.x, pt.y);
            }
          } else {
            first = true;
          }
        }
        context.stroke();
      }

      for (let lonDeg = 0; lonDeg < 360; lonDeg += 45) {
        const lambda = lonDeg * (Math.PI / 180);
        context.beginPath();
        let first = true;
        for (let latDeg = -80; latDeg <= 80; latDeg += 6) {
          const phi = latDeg * (Math.PI / 180);
          const pt = project(phi, lambda, state.rotation, state.tilt);
          if (pt.visible) {
            if (first) {
              context.moveTo(pt.x, pt.y);
              first = false;
            } else {
              context.lineTo(pt.x, pt.y);
            }
          } else {
            first = true;
          }
        }
        context.stroke();
      }

      landmassPoints.forEach((pt) => {
        const proj = project(pt.lat, pt.lon, state.rotation, state.tilt);
        if (proj.visible) {
          const alpha = 0.12 + 0.25 * proj.depthRatio;
          context.beginPath();
          context.arc(proj.x, proj.y, 1.05, 0, Math.PI * 2);
          context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          context.fill();
        }
      });

      const cairo = nodes[0];
      const cairoPt = project(cairo.lat, cairo.lon, state.rotation, state.tilt);

      nodes.slice(1).forEach((dest, i) => {
        const destPt = project(dest.lat, dest.lon, state.rotation, state.tilt);
        if (cairoPt.visible || destPt.visible) {
          const midX = (cairoPt.x + destPt.x) / 2 + (i % 2 === 0 ? -6 : 6);
          const midY = (cairoPt.y + destPt.y) / 2 - (16 + i * 3);

          context.beginPath();
          context.moveTo(cairoPt.x, cairoPt.y);
          context.quadraticCurveTo(midX, midY, destPt.x, destPt.y);
          context.strokeStyle = `rgba(232, 74, 91, ${0.45 + 0.25 * Math.sin(pulseTime * 1.5 + i)})`;
          context.setLineDash([3, 4]);
          context.lineWidth = 1.3;
          context.stroke();
          context.setLineDash([]);

          const tProgress = (pulseTime * 0.65 + i * 0.25) % 1;
          const px =
            (1 - tProgress) * (1 - tProgress) * cairoPt.x +
            2 * (1 - tProgress) * tProgress * midX +
            tProgress * tProgress * destPt.x;
          const py =
            (1 - tProgress) * (1 - tProgress) * cairoPt.y +
            2 * (1 - tProgress) * tProgress * midY +
            tProgress * tProgress * destPt.y;

          context.beginPath();
          context.arc(px, py, 2.5, 0, Math.PI * 2);
          context.fillStyle = '#FFFFFF';
          context.shadowColor = '#FF6B6B';
          context.shadowBlur = 8;
          context.fill();
          context.shadowBlur = 0;
        }
      });

      nodes.forEach((node) => {
        const pt = project(node.lat, node.lon, state.rotation, state.tilt);
        if (pt.visible) {
          const alpha = Math.max(0.4, pt.depthRatio);

          if (node.isHQ) {
            const beaconR = 5 + (Math.sin(pulseTime * 3.2) + 1) * 3;
            context.beginPath();
            context.arc(pt.x, pt.y, beaconR, 0, Math.PI * 2);
            context.strokeStyle = `rgba(232, 74, 91, ${0.7 * alpha})`;
            context.lineWidth = 1.2;
            context.stroke();
          }

          context.beginPath();
          context.arc(pt.x, pt.y, node.isHQ ? 5.5 : 4, 0, Math.PI * 2);
          context.fillStyle = node.isHQ
            ? `rgba(232, 74, 91, ${0.45 * alpha})`
            : `rgba(242, 138, 50, ${0.35 * alpha})`;
          context.fill();

          context.beginPath();
          context.arc(pt.x, pt.y, node.isHQ ? 3.5 : 2.5, 0, Math.PI * 2);
          context.fillStyle = node.color;
          context.shadowColor = node.color;
          context.shadowBlur = node.isHQ ? 10 : 5;
          context.fill();
          context.shadowBlur = 0;

          const targetX = pt.x + node.labelOffset.x;
          const targetY = pt.y + node.labelOffset.y;

          context.beginPath();
          context.moveTo(pt.x, pt.y);
          context.lineTo(targetX, targetY);
          context.strokeStyle = `rgba(255, 255, 255, ${0.45 * alpha})`;
          context.lineWidth = 0.8;
          context.stroke();

          context.font = 'bold 9px Inter, sans-serif';
          const textWidth = context.measureText(node.name).width;
          const badgeX =
            node.labelOffset.align === 'right' ? targetX - textWidth - 8 : targetX - 4;
          const badgeY = targetY - 9;

          context.fillStyle = `rgba(14, 6, 26, ${0.92 * alpha})`;
          context.fillRect(badgeX, badgeY, textWidth + 8, 14);
          context.strokeStyle = node.isHQ
            ? `rgba(232, 74, 91, ${0.85 * alpha})`
            : `rgba(255, 255, 255, ${0.3 * alpha})`;
          context.lineWidth = 0.8;
          context.strokeRect(badgeX, badgeY, textWidth + 8, 14);

          context.fillStyle = node.isHQ ? '#FFF0E9' : `rgba(255, 255, 255, ${0.95 * alpha})`;
          context.fillText(node.name, badgeX + 4, targetY + 2);
        }
      });

      if (!reducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();

    const handleMouseDown = (e: MouseEvent) => {
      const state = stateRef.current;
      state.isDragging = true;
      state.dragStartX = e.clientX;
      state.dragStartY = e.clientY;
      state.dragStartRotation = state.baseRotation;
      state.dragStartTilt = state.tilt;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const state = stateRef.current;
      if (!state.isDragging) return;
      const dx = e.clientX - state.dragStartX;
      const dy = e.clientY - state.dragStartY;
      state.baseRotation = state.dragStartRotation + dx * 0.008;
      state.rotation = state.baseRotation;
      state.tilt = Math.max(-0.5, Math.min(0.5, state.dragStartTilt + dy * 0.005));
      if (reducedMotion) render();
    };

    const handleMouseUp = () => {
      stateRef.current.isDragging = false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const state = stateRef.current;
        state.isDragging = true;
        state.dragStartX = e.touches[0].clientX;
        state.dragStartY = e.touches[0].clientY;
        state.dragStartRotation = state.baseRotation;
        state.dragStartTilt = state.tilt;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      const state = stateRef.current;
      if (!state.isDragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - state.dragStartX;
      const dy = e.touches[0].clientY - state.dragStartY;
      state.baseRotation = state.dragStartRotation + dx * 0.008;
      state.rotation = state.baseRotation;
      state.tilt = Math.max(-0.5, Math.min(0.5, state.dragStartTilt + dy * 0.005));
      if (reducedMotion) render();
    };

    const handleTouchEnd = () => {
      stateRef.current.isDragging = false;
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [size]);

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="cursor-grab select-none active:cursor-grabbing"
        aria-label="Interactive Academic Connection Globe (Cairo to German Universities)"
      />
      <div className="pointer-events-none absolute inset-x-0 -bottom-3 text-center">
        <span className="inline-block rounded-full border border-white/15 bg-[#0E061A]/90 px-3 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white/90 shadow-xs backdrop-blur-md">
          Cairo • Germany Academic Bridge
        </span>
      </div>
    </div>
  );
};
