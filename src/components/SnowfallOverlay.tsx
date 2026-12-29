import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  opacity: number;
  kind: 'dot' | 'crystal' | 'glow';
  rotation: number;
  rotSpeed: number;
}

export function SnowfallOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const flakeCount = width < 640 ? 75 : 135;
    const flakes: Flake[] = Array.from({ length: flakeCount }, () => {
      const r = Math.random();
      const kind: Flake['kind'] = r > 0.78 ? 'crystal' : r > 0.56 ? 'glow' : 'dot';
      const radius =
        kind === 'crystal'
          ? 3.8 + Math.random() * 4.2
          : kind === 'glow'
            ? 2.2 + Math.random() * 3.0
            : 1.4 + Math.random() * 2.4;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius,
        speedY: 0.45 + Math.random() * 1.25,
        driftX: (Math.random() - 0.5) * 0.45,
        swayAmp: 0.45 + Math.random() * 1.2,
        swaySpeed: 0.008 + Math.random() * 0.016,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.55 + Math.random() * 0.42,
        kind,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.014,
      };
    });

    const drawCrystal = (f: Flake) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rotation);
      ctx.strokeStyle = `rgba(240, 249, 255, ${f.opacity})`;
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -f.radius);
        ctx.moveTo(0, -f.radius * 0.6);
        ctx.lineTo(-f.radius * 0.25, -f.radius * 0.8);
        ctx.moveTo(0, -f.radius * 0.6);
        ctx.lineTo(f.radius * 0.25, -f.radius * 0.8);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawFlakes = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        if (f.kind === 'crystal') {
          drawCrystal(f);
        } else if (f.kind === 'glow') {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 1.8);
          grad.addColorStop(0, `rgba(255, 255, 255, ${f.opacity})`);
          grad.addColorStop(0.5, `rgba(224, 242, 254, ${f.opacity * 0.45})`);
          grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * 1.8, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(248, 250, 252, ${f.opacity})`;
          ctx.fill();
        }
      }
    };

    if (prefersReduced) {
      drawFlakes();
      const handleStaticResize = () => {
        resize();
        drawFlakes();
      };
      window.addEventListener('resize', handleStaticResize);
      return () => {
        window.removeEventListener('resize', handleStaticResize);
      };
    }

    let animId = 0;
    let tick = 0;

    const render = () => {
      tick += 1;
      for (const f of flakes) {
        f.y += f.speedY;
        f.x += f.driftX + Math.sin(tick * f.swaySpeed + f.phase) * f.swayAmp * 0.45;
        f.rotation += f.rotSpeed;

        if (f.y > height + 12) {
          f.y = -12;
          f.x = Math.random() * width;
        }
        if (f.x > width + 12) f.x = -12;
        if (f.x < -12) f.x = width + 12;
      }
      drawFlakes();
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
    />
  );
}
