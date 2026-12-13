import React, { useEffect, useId, useRef } from 'react';

export interface RealisticBurnEffectProps {
  variant?: 'ship' | 'building';
  /** Pass true when parent ship container applies scaleX(-1) so wind drift stays natural */
  flipX?: boolean;
  /** Optional seed so each ship/building flickers independently */
  seed?: string | number;
  /** Intensity multiplier (default 1) */
  intensity?: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  rotation: number;
  vr: number;
  warmth: number;
  layer: 'core' | 'wisp';
}

interface EmberSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  phase: number;
}

interface FlameLobe {
  offsetX: number;
  offsetY: number;
  baseWidth: number;
  height: number;
  speed: number;
  phase: number;
  lean: number;
}

const hashSeed = (seed: string | number | undefined): number => {
  if (seed === undefined || seed === null) return 17;
  const str = String(seed);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
};

export const RealisticBurnEffect: React.FC<RealisticBurnEffectProps> = ({
  variant = 'ship',
  flipX = false,
  seed,
  intensity = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const svgRawId = useId();
  const safeId = svgRawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const numericSeed = hashSeed(seed);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Logical canvas coordinate space (dpr=1 saves 4x pixel fill on mobile)
    const W = 240;
    const H = 285;
    canvas.width = W;
    canvas.height = H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const sx = (v: number) => v * 0.75;
    const sy = (v: number) => v * 0.75;

    const emitters =
      variant === 'building'
        ? [
            { x: sx(118), y: sy(274), scale: 0.9 * intensity },
            { x: sx(162), y: sy(244), scale: 1.12 * intensity },
            { x: sx(204), y: sy(278), scale: 0.84 * intensity },
          ]
        : [
            { x: sx(170), y: sy(286), scale: 1.02 * intensity },
            { x: sx(190), y: sy(294), scale: 0.74 * intensity },
          ];

    // Keep visual wind drifting smoothly upward-right across the entire harbor regardless of ship scaleX flip
    const windDir = flipX ? -1 : 1;

    const smokePuffs: SmokePuff[] = [];
    const embers: EmberSpark[] = [];

    const flameLobes: FlameLobe[] = [];
    emitters.forEach((em, idx) => {
      const lobeCount = variant === 'building' ? 2 : 2;
      for (let i = 0; i < lobeCount; i++) {
        const spread = (i - (lobeCount - 1) / 2) * (variant === 'building' ? 7 : 6);
        flameLobes.push({
          offsetX: em.x + spread,
          offsetY: em.y + ((i % 2) * 2 - 1),
          baseWidth: (10 + (i % 2) * 4) * em.scale,
          height: (28 + ((i + idx) % 3) * 8) * em.scale,
          speed: 3.2 + ((i * 1.3 + idx) % 2.0),
          phase: numericSeed * 0.13 + i * 1.47 + idx * 2.1,
          lean: windDir * (4 + (i % 2) * 3),
        });
      }
    });

    const spawnSmoke = (prewarmFrac = 0) => {
      const em = emitters[Math.floor(Math.random() * emitters.length)];
      const isCore = Math.random() < 0.72;
      const maxLife = (variant === 'building' ? 115 : 95) + Math.random() * 45;
      const startLife = maxLife * (1 - prewarmFrac);
      const vx = windDir * ((variant === 'building' ? 0.55 : 0.78) + Math.random() * 0.42);
      const vy = -((variant === 'building' ? 1.45 : 1.25) + Math.random() * 0.55);

      const puff: SmokePuff = {
        x: em.x + (Math.random() - 0.5) * (variant === 'building' ? 22 : 16),
        y: em.y - 18 - Math.random() * 14,
        vx,
        vy,
        radius: (isCore ? 12 : 16) * em.scale,
        maxRadius: (isCore ? 42 : 54) * em.scale * (0.85 + Math.random() * 0.45),
        life: startLife,
        maxLife,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.024,
        warmth: 0.75 + Math.random() * 0.25,
        layer: isCore ? 'core' : 'wisp',
      };

      // Advance prewarmed puffs so the smoke column is already full on mount
      if (prewarmFrac > 0) {
        const steps = Math.floor(maxLife * prewarmFrac);
        for (let s = 0; s < steps; s++) {
          puff.x += puff.vx * (1 + (s / maxLife) * 0.35);
          puff.y += puff.vy;
          puff.rotation += puff.vr;
        }
        const progress = prewarmFrac;
        puff.radius = puff.radius + (puff.maxRadius - puff.radius) * Math.pow(progress, 0.7);
      }

      smokePuffs.push(puff);
    };

    const spawnEmber = () => {
      const em = emitters[Math.floor(Math.random() * emitters.length)];
      const maxLife = 36 + Math.random() * 32;
      embers.push({
        x: em.x + (Math.random() - 0.5) * 26,
        y: em.y - 8 - Math.random() * 16,
        vx: windDir * (0.35 + Math.random() * 0.75) + (Math.random() - 0.5) * 0.5,
        vy: -(1.6 + Math.random() * 1.9),
        size: 1.1 + Math.random() * 1.6,
        life: maxLife,
        maxLife,
        phase: Math.random() * Math.PI * 2,
      });
    };

    // Prewarm compact smoke column so destroyed entities show smoke immediately without high loop count
    const initialPuffs = variant === 'building' ? 12 : 9;
    for (let i = 0; i < initialPuffs; i++) {
      spawnSmoke(i / initialPuffs);
    }

    let frame = 0;
    let rafId = 0;
    let lastDrawTime = 0;
    const frameIntervalMs = 85; // ~12 FPS cap keeps mobile CPU & GPU cool

    const drawFlameTongue = (
      bx: number,
      by: number,
      bw: number,
      bh: number,
      sway: number,
      lean: number,
      t: number,
      phase: number
    ) => {
      const tipX = bx + lean + sway;
      const tipY = by - bh;

      // 1. Outer orange-red flame sheath
      ctx.beginPath();
      ctx.moveTo(bx - bw, by);
      ctx.bezierCurveTo(
        bx - bw * 1.15,
        by - bh * 0.36,
        bx - bw * 0.35 + sway * 0.45,
        by - bh * 0.72,
        tipX,
        tipY
      );
      ctx.bezierCurveTo(
        bx + bw * 0.38 + sway * 0.5,
        by - bh * 0.72,
        bx + bw * 1.12,
        by - bh * 0.34,
        bx + bw,
        by
      );
      ctx.quadraticCurveTo(bx, by + bw * 0.32, bx - bw, by);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.78)';
      ctx.fill();

      // 2. Inner golden-yellow flame core
      const ibw = bw * 0.58;
      const ibh = bh * 0.7;
      const itipX = bx + lean * 0.65 + sway * 0.75 + Math.sin(t * 7 + phase) * 1.2;
      const itipY = by - ibh;

      ctx.beginPath();
      ctx.moveTo(bx - ibw, by);
      ctx.bezierCurveTo(
        bx - ibw * 1.05,
        by - ibh * 0.38,
        bx - ibw * 0.3 + sway * 0.3,
        by - ibh * 0.76,
        itipX,
        itipY
      );
      ctx.bezierCurveTo(
        bx + ibw * 0.3 + sway * 0.3,
        by - ibh * 0.76,
        bx + ibw * 1.05,
        by - ibh * 0.38,
        bx + ibw,
        by
      );
      ctx.quadraticCurveTo(bx, by + ibw * 0.24, bx - ibw, by);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
      ctx.fill();
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      if (now - lastDrawTime < frameIntervalMs) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = lastDrawTime === 0 ? 1 : Math.min((now - lastDrawTime) / 16.67, 5);
      lastDrawTime = now;
      const t = now * 0.001;
      frame += 1;

      ctx.clearRect(0, 0, W, H);

      const maxSmoke = variant === 'building' ? 14 : 10;
      if (frame % 2 === 0 && smokePuffs.length < maxSmoke) {
        spawnSmoke(0);
      }
      if (frame % 3 === 0 && embers.length < 6) {
        spawnEmber();
      }

      // 1. Update & Draw Lightweight Volumetric Smoke Plume
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const p = smokePuffs[i];
        p.life -= dt;
        if (p.life <= 0) {
          smokePuffs.splice(i, 1);
          continue;
        }

        const progress = 1 - p.life / p.maxLife;
        const curl = Math.sin(t * 2.0 + p.rotation + progress * 3.5) * 0.2;
        p.x += (p.vx * (1 + progress * 0.4) + curl) * dt * 0.75;
        p.y += p.vy * (1 - progress * 0.12) * dt * 0.75;
        p.rotation += p.vr * dt;
        p.radius = p.radius + (p.maxRadius * 0.78 - p.radius) * 0.032 * dt;

        const fadeIn = Math.min(1, progress * 7.5);
        const fadeOut = Math.pow(Math.max(0, 1 - Math.max(0, progress - 0.55) / 0.45), 1.35);
        const baseAlpha = p.layer === 'core' ? 0.56 : 0.34;
        const alpha = baseAlpha * fadeIn * fadeOut;

        if (alpha <= 0.02) continue;

        const underGlow = Math.max(0, 1 - progress * 3.1) * p.warmth;
        const r = p.radius;

        ctx.fillStyle = underGlow > 0.2
          ? `rgba(${Math.round(45 + underGlow * 100)}, ${Math.round(30 + underGlow * 40)}, 24, ${alpha * 0.55})`
          : `rgba(42, 38, 36, ${alpha * 0.45})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(20, 17, 16, ${alpha * 0.72})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Firelight Glow & Flickering Flames
      for (const em of emitters) {
        const glowR = (variant === 'building' ? 38 : 34) * em.scale;
        ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
        ctx.beginPath();
        ctx.arc(em.x, em.y - 8, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const lobe of flameLobes) {
        const flickerH =
          lobe.height *
          (0.86 + 0.16 * Math.sin(t * lobe.speed * 1.9 + lobe.phase));
        const flickerW =
          lobe.baseWidth * (0.9 + 0.12 * Math.cos(t * lobe.speed * 2.1 + lobe.phase));
        const sway = Math.sin(t * lobe.speed * 2.0 + lobe.phase) * 4.2;

        drawFlameTongue(
          lobe.offsetX,
          lobe.offsetY,
          flickerW,
          flickerH,
          sway,
          lobe.lean,
          t,
          lobe.phase
        );
      }

      // 3. Embers / Sparks
      for (let i = embers.length - 1; i >= 0; i--) {
        const s = embers[i];
        s.life -= dt;
        if (s.life <= 0) {
          embers.splice(i, 1);
          continue;
        }
        const prog = 1 - s.life / s.maxLife;
        s.x += (s.vx + Math.sin(t * 7 + s.phase) * 0.35) * dt * 0.75;
        s.y += s.vy * dt * 0.75;

        const sparkAlpha = Math.max(0, 1 - prog);
        ctx.fillStyle =
          prog < 0.4
            ? `rgba(255, 248, 185, ${sparkAlpha})`
            : `rgba(251, 146, 60, ${sparkAlpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (1 - prog * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastDrawTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (!document.hidden) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [variant, flipX, numericSeed, intensity]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 15,
        overflow: 'visible',
      }}
    >
      {/* 1. Localized Hull Scratches, Splintered Breach & Scorch Marks (NO full-ship blackening) */}
      {variant === 'ship' ? (
        <>
          {/* Warm orange fire reflection cast directly across the mid-deck & hull */}
          <div
            style={{
              position: 'absolute',
              left: '16%',
              top: '28%',
              width: '72%',
              height: '52%',
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at 58% 58%, rgba(255, 145, 35, 0.36) 0%, rgba(234, 88, 12, 0.16) 45%, transparent 78%)',
              pointerEvents: 'none',
            }}
          />

          {/* Localized charred impact breach & jagged hull scratches on the ship side */}
          <svg
            viewBox="0 0 200 190"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              overflow: 'visible',
            }}
          >
            <defs>
              <radialGradient id={`hull-scorch-${safeId}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(10, 6, 4, 0.94)" />
                <stop offset="45%" stopColor="rgba(26, 14, 8, 0.78)" />
                <stop offset="78%" stopColor="rgba(48, 22, 10, 0.32)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
              <radialGradient id={`hull-ember-${safeId}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255, 220, 120, 0.92)" />
                <stop offset="45%" stopColor="rgba(249, 115, 22, 0.72)" />
                <stop offset="100%" stopColor="rgba(220, 38, 38, 0)" />
              </radialGradient>
            </defs>

            {/* Primary mid-hull soot halo & breach crater */}
            <ellipse cx="114" cy="118" rx="30" ry="15" transform="rotate(-7 114 118)" fill={`url(#hull-scorch-${safeId})`} />
            <ellipse cx="94" cy="122" rx="18" ry="9" transform="rotate(5 94 122)" fill={`url(#hull-scorch-${safeId})`} />

            {/* Jagged splintered hull breach hole */}
            <path
              d="M98,113 L105,107 L110,112 L118,106 L124,113 L133,111 L128,119 L135,125 L123,124 L117,129 L111,123 L101,126 L95,120 Z"
              fill="#0b0604"
              fillOpacity="0.92"
              stroke="#2a1408"
              strokeWidth="1.2"
            />

            {/* Hot glowing ember core inside the hull breach */}
            <ellipse cx="114" cy="117" rx="10" ry="4.5" fill={`url(#hull-ember-${safeId})`} />

            {/* Sharp battle scratches & splinter streaks radiating across the hull planks */}
            <g stroke="#0d0705" strokeLinecap="round" opacity="0.88">
              <path d="M74,115 L96,118 L104,115" strokeWidth="2.1" fill="none" />
              <path d="M78,123 L100,121 L110,124" strokeWidth="1.7" fill="none" />
              <path d="M84,108 L99,113" strokeWidth="1.5" fill="none" />
              <path d="M126,112 L146,105 L154,107" strokeWidth="2.0" fill="none" />
              <path d="M128,119 L149,115" strokeWidth="1.8" fill="none" />
              <path d="M123,125 L143,128 L151,125" strokeWidth="1.6" fill="none" />
              <path d="M107,104 L112,96" strokeWidth="1.6" fill="none" />
              <path d="M119,105 L125,95" strokeWidth="1.5" fill="none" />
            </g>

            {/* Glowing orange ember edges inside select scratch cracks */}
            <g stroke="#f97316" strokeLinecap="round" opacity="0.72">
              <path d="M98,116 L106,114" strokeWidth="1.1" fill="none" />
              <path d="M122,114 L131,112" strokeWidth="1.1" fill="none" />
              <path d="M112,123 L121,124" strokeWidth="1.1" fill="none" />
            </g>
          </svg>
        </>
      ) : (
        <>
          {/* Warm golden-orange firelight wash across building walls & roof */}
          <div
            style={{
              position: 'absolute',
              left: '6%',
              top: '18%',
              width: '88%',
              height: '72%',
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at 50% 58%, rgba(255, 148, 36, 0.36) 0%, rgba(234, 88, 12, 0.16) 52%, transparent 80%)',
              pointerEvents: 'none',
            }}
          />

          {/* Localized roof & facade scorch cracks on the burning building */}
          <svg
            viewBox="0 0 200 200"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <radialGradient id={`bldg-scorch-${safeId}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(14, 8, 6, 0.85)" />
                <stop offset="55%" stopColor="rgba(34, 16, 8, 0.45)" />
                <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
              </radialGradient>
            </defs>
            <ellipse cx="96" cy="96" rx="28" ry="18" fill={`url(#bldg-scorch-${safeId})`} />
            <ellipse cx="64" cy="126" rx="22" ry="14" fill={`url(#bldg-scorch-${safeId})`} />
            <ellipse cx="136" cy="128" rx="22" ry="14" fill={`url(#bldg-scorch-${safeId})`} />
            <g stroke="#140905" strokeLinecap="round" opacity="0.82" fill="none">
              <path d="M78,94 L94,88 L108,97" strokeWidth="2.2" />
              <path d="M54,124 L72,118 L80,127" strokeWidth="1.9" />
              <path d="M124,126 L142,119 L150,128" strokeWidth="1.9" />
            </g>
            <g stroke="#fb923c" strokeLinecap="round" opacity="0.68" fill="none">
              <path d="M88,92 L97,89" strokeWidth="1.2" />
              <path d="M62,122 L71,120" strokeWidth="1.1" />
              <path d="M132,124 L141,121" strokeWidth="1.1" />
            </g>
          </svg>
        </>
      )}

      {/* 2. High-Craft Volumetric Fire, Embers & Billowing Diagonal Smoke Canvas */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          left: '-25%',
          top: '-110%',
          width: '150%',
          height: '215%',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

export default React.memo(RealisticBurnEffect);
