import React, { useEffect, useRef } from 'react';

export interface ParticlesEffectProps {
  // Option to auto-emit harbor damage if active
  portDestroyed?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  life: number;
  maxLife: number;
  type: 'fire' | 'smoke' | 'spark' | 'water' | 'gold';
}

export default function ParticlesEffect({ portDestroyed }: ParticlesEffectProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationRef = useRef<number | null>(null);

  const startLoopRef = useRef<(() => void) | null>(null);

  // Resize handler to keep canvas aligned with its parent
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        canvas.width = Math.round(rect.width);
        canvas.height = Math.round(rect.height);
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    const timer = setTimeout(handleResize, 120);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timer);
    };
  }, []);

  // On-demand Animation Loop (only runs while particles exist and tab is visible)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTime = 0;
    const fpsInterval = 1000 / 20; // 20 FPS cap for thermal efficiency

    const render = (now: number) => {
      animationRef.current = null;
      if (document.hidden) {
        return;
      }

      const particles = particlesRef.current;
      if (particles.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      const elapsed = now - lastTime;
      if (elapsed >= fpsInterval) {
        lastTime = now - (elapsed % fpsInterval);

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.gravity;
          p.life -= 1.5;

          if (p.type === 'smoke') {
            p.size += 0.25;
            p.alpha = Math.max(0, p.life / p.maxLife);
          } else if (p.type === 'fire') {
            p.size = Math.max(0.1, p.size * 0.94);
            p.alpha = Math.max(0, p.life / p.maxLife);
          } else {
            p.alpha = Math.max(0, p.life / p.maxLife);
          }

          if (p.life <= 0 || p.size <= 0.1 || p.alpha <= 0) {
            particles.splice(i, 1);
            continue;
          }

          ctx.globalAlpha = p.alpha;

          if (p.type === 'spark') {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.size;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 1.5, p.y - p.vy * 1.5);
            ctx.stroke();
          } else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      if (particlesRef.current.length > 0 && !document.hidden) {
        animationRef.current = requestAnimationFrame(render);
      } else if (particlesRef.current.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    const startLoop = () => {
      if (animationRef.current === null && particlesRef.current.length > 0 && !document.hidden) {
        lastTime = performance.now();
        animationRef.current = requestAnimationFrame(render);
      }
    };

    startLoopRef.current = startLoop;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (animationRef.current !== null) {
          cancelAnimationFrame(animationRef.current);
          animationRef.current = null;
        }
      } else if (particlesRef.current.length > 0) {
        startLoop();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (particlesRef.current.length > 0) {
      startLoop();
    }

    return () => {
      startLoopRef.current = null;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, []);

  // Function to spawn particles at dynamic coordinates
  const spawnExplosion = (pctX: number, pctY: number, count = 20, type: string = 'explosion') => {
    if (document.hidden) return;
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;

    const px = (pctX / 100) * canvas.width;
    const py = (pctY / 100) * canvas.height;

    const particles = particlesRef.current;
    const MAX_PARTICLES = 36;
    if (particles.length >= MAX_PARTICLES) {
      particles.splice(0, particles.length - Math.floor(MAX_PARTICLES * 0.6));
    }

    const cappedCount = Math.min(count, 20);

    if (type === 'explosion' || type === 'destroy') {
      const actualCount = type === 'destroy' ? Math.min(28, cappedCount * 1.3) : cappedCount;

      for (let i = 0; i < actualCount * 0.5; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 8;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (1 + Math.random() * 2),
          size: 1 + Math.random() * 2.5,
          color: Math.random() > 0.4 ? '#fbbf24' : '#ffffff',
          alpha: 1,
          decay: 0.02,
          gravity: 0.15,
          life: 18 + Math.random() * 20,
          maxLife: 38,
          type: 'spark'
        });
      }

      for (let i = 0; i < actualCount * 0.4; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.5 + Math.random() * 4;
        const colors = ['#ef4444', '#f97316', '#facc15', '#ffffff'];
        const color = colors[Math.floor(Math.random() * colors.length)];
        particles.push({
          x: px + (Math.random() - 0.5) * 15,
          y: py + (Math.random() - 0.5) * 15,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1,
          size: 6 + Math.random() * 8,
          color,
          alpha: 1,
          decay: 0.03,
          gravity: -0.05,
          life: 15 + Math.random() * 15,
          maxLife: 30,
          type: 'fire'
        });
      }

      for (let i = 0; i < actualCount * 0.3; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.2 + Math.random() * 2;
        const shade = 40 + Math.floor(Math.random() * 60);
        const color = `rgb(${shade}, ${shade}, ${shade})`;
        particles.push({
          x: px + (Math.random() - 0.5) * 20,
          y: py + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          size: 10 + Math.random() * 12,
          color,
          alpha: 0.8,
          decay: 0.01,
          gravity: -0.08,
          life: 22 + Math.random() * 25,
          maxLife: 47,
          type: 'smoke'
        });
      }
    } else if (type === 'fire-ember') {
      for (let i = 0; i < Math.min(2, cappedCount); i++) {
        particles.push({
          x: px + (Math.random() - 0.5) * 40,
          y: py + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 1.5,
          vy: -1.5 - Math.random() * 2,
          size: 4 + Math.random() * 5,
          color: Math.random() > 0.5 ? '#f97316' : '#ef4444',
          alpha: 0.9,
          decay: 0.02,
          gravity: -0.03,
          life: 18 + Math.random() * 15,
          maxLife: 33,
          type: 'fire'
        });
      }
    } else if (type === 'water-splash') {
      for (let i = 0; i < cappedCount; i++) {
        const angle = -Math.PI / 4 - Math.random() * Math.PI / 2;
        const speed = 1.5 + Math.random() * 5;
        const color = Math.random() > 0.5 ? '#e0f2fe' : '#7dd3fc';
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 4,
          color,
          alpha: 0.9,
          decay: 0.02,
          gravity: 0.18,
          life: 20 + Math.random() * 15,
          maxLife: 35,
          type: 'water'
        });
      }
    } else if (type === 'gold-gain') {
      for (let i = 0; i < Math.min(12, cappedCount); i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
        const speed = 2 + Math.random() * 4;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 3 + Math.random() * 3,
          color: '#fbbf24',
          alpha: 1,
          decay: 0.015,
          gravity: 0.12,
          life: 22 + Math.random() * 15,
          maxLife: 37,
          type: 'gold'
        });
      }
    }

    startLoopRef.current?.();
  };

  // Listen to custom window events for dynamic triggerings across app
  useEffect(() => {
    const handleSpawnRequest = (e: Event) => {
      const customEvent = e as CustomEvent<{ x: number; y: number; type: string; count?: number }>;
      const { x, y, type, count } = customEvent.detail;
      spawnExplosion(x, y, count || 18, type);
    };

    window.addEventListener('spawn-pirate-particles', handleSpawnRequest);
    return () => {
      window.removeEventListener('spawn-pirate-particles', handleSpawnRequest);
    };
  }, []);

  // Continuous effect if the port is destroyed (slowed cadence & paused while tab hidden)
  useEffect(() => {
    if (!portDestroyed) return;

    const interval = setInterval(() => {
      if (document.hidden) return;
      const locations = [
        { x: 12, y: 35 },
        { x: 74, y: 22 },
        { x: 45, y: 48 },
        { x: 50, y: 55 },
        { x: 30, y: 42 }
      ];
      const loc = locations[Math.floor(Math.random() * locations.length)];
      spawnExplosion(loc.x, loc.y, 1, 'fire-ember');
    }, 3500);

    return () => clearInterval(interval);
  }, [portDestroyed]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 99,
      }}
    />
  );
}
