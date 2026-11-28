import React, { useEffect, useRef } from 'react';

interface ConstellationBackgroundProps {
  shimmerActive?: boolean;
}

interface Particle {
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  radius: number;
  depth: number;
  tone: 'gold' | 'champagne' | 'mist';
  alpha: number;
  phase: number;
  twinkleSpeed: number;
}

/**
 * Subtle Luxury Constellation Network Background.
 * Supports a 2-second luminous shimmer mode (`shimmerActive`) when clicking "Başla",
 * making dots and connected network lines sparkle in warm champagne-gold.
 */
export const ConstellationBackground: React.FC<ConstellationBackgroundProps> = ({
  shimmerActive = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shimmerRef = useRef(shimmerActive);

  useEffect(() => {
    shimmerRef.current = shimmerActive;
  }, [shimmerActive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animFrameId = 0;

    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let cursorPxX = -9999;
    let cursorPxY = -9999;

    // Smoothly interpolated shimmer intensity (0 = calm idle, 1 = active 2s sparkle)
    let shimmerIntensity = 0;
    let elapsedTime = 0;

    const particles: Particle[] = [];

    const initParticles = () => {
      particles.length = 0;
      const area = width * height;
      const count = Math.max(40, Math.min(92, Math.round(area / 18500)));
      const tones: Particle['tone'][] = ['gold', 'champagne', 'mist'];

      for (let i = 0; i < count; i++) {
        particles.push({
          baseX: Math.random() * width,
          baseY: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.16,
          vy: (Math.random() - 0.5) * 0.16,
          radius: 0.95 + Math.random() * 1.4,
          depth: 0.35 + Math.random() * 0.75,
          tone: tones[i % tones.length],
          alpha: 0.13 + Math.random() * 0.16,
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 4.5 + Math.random() * 5.5
        });
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetMouseX = e.clientX / Math.max(1, width) - 0.5;
      targetMouseY = e.clientY / Math.max(1, height) - 0.5;
      cursorPxX = e.clientX;
      cursorPxY = e.clientY;
    };

    const handleMouseLeave = () => {
      cursorPxX = -9999;
      cursorPxY = -9999;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave);

    const LINK_DISTANCE = 156;
    const PARALLAX_AMPLITUDE = 26;

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      elapsedTime += 0.016;

      // Smoothly ramp shimmer up when active, and gently fade back down
      const targetShimmer = shimmerRef.current ? 1 : 0;
      shimmerIntensity += (targetShimmer - shimmerIntensity) * (shimmerRef.current ? 0.12 : 0.06);

      smoothMouseX += (targetMouseX - smoothMouseX) * 0.045;
      smoothMouseY += (targetMouseY - smoothMouseY) * 0.045;

      const speedMul = 1 + shimmerIntensity * 2.2;
      const centerX = width * 0.5;
      const centerY = height * 0.5;

      const screenPositions: { x: number; y: number; p: Particle; twinkle: number }[] = new Array(
        particles.length
      );

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.baseX += p.vx * speedMul;
        p.baseY += p.vy * speedMul;

        if (p.baseX < -40) p.baseX = width + 40;
        else if (p.baseX > width + 40) p.baseX = -40;
        if (p.baseY < -40) p.baseY = height + 40;
        else if (p.baseY > height + 40) p.baseY = -40;

        let sx = p.baseX - smoothMouseX * PARALLAX_AMPLITUDE * p.depth;
        let sy = p.baseY - smoothMouseY * PARALLAX_AMPLITUDE * p.depth;

        const dxCursor = sx - cursorPxX;
        const dyCursor = sy - cursorPxY;
        const distCursorSq = dxCursor * dxCursor + dyCursor * dyCursor;
        if (distCursorSq < 28900 && distCursorSq > 1) {
          const distCursor = Math.sqrt(distCursorSq);
          const factor = (1 - distCursor / 170) * 6.5 * p.depth;
          sx += (dxCursor / distCursor) * factor;
          sy += (dyCursor / distCursor) * factor;
        }

        // Radial ripple wave outward from center during shimmer mode
        const distFromCenter = Math.hypot(sx - centerX, sy - centerY);
        const wave =
          0.5 +
          0.5 * Math.sin(elapsedTime * p.twinkleSpeed - distFromCenter * 0.012 + p.phase);

        screenPositions[i] = { x: sx, y: sy, p, twinkle: wave };
      }

      // Draw connecting golden network threads
      const effectiveLinkDist = LINK_DISTANCE + shimmerIntensity * 28;
      ctx.lineWidth = 0.65 + shimmerIntensity * 0.55;

      for (let i = 0; i < screenPositions.length; i++) {
        const a = screenPositions[i];
        for (let j = i + 1; j < screenPositions.length; j++) {
          const b = screenPositions[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < effectiveLinkDist * effectiveLinkDist) {
            const dist = Math.sqrt(distSq);
            const proximity = 1 - dist / effectiveLinkDist;
            const midX = (a.x + b.x) * 0.5;
            const midY = (a.y + b.y) * 0.5;
            const cDist = Math.hypot(midX - cursorPxX, midY - cursorPxY);
            const cursorBoost = cDist < 190 ? (1 - cDist / 190) * 0.055 : 0;

            const shimmerLineBoost =
              shimmerIntensity * proximity * (0.18 + 0.24 * ((a.twinkle + b.twinkle) * 0.5));
            const lineAlpha = Math.min(0.65, proximity * 0.085 + cursorBoost + shimmerLineBoost);

            ctx.strokeStyle =
              shimmerIntensity > 0.15
                ? `rgba(240, 221, 169, ${lineAlpha.toFixed(3)})`
                : `rgba(214, 182, 109, ${lineAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw glowing constellation nodes
      for (let i = 0; i < screenPositions.length; i++) {
        const { x, y, p, twinkle } = screenPositions[i];
        const cDist = Math.hypot(x - cursorPxX, y - cursorPxY);
        const cursorBoost = cDist < 180 ? (1 - cDist / 180) * 0.1 : 0;
        const shimmerNodeBoost = shimmerIntensity * (0.28 + 0.52 * twinkle);
        const alpha = Math.min(0.95, p.alpha + cursorBoost + shimmerNodeBoost);
        const drawRadius = p.radius * (1 + shimmerIntensity * 0.65 * twinkle);

        if (shimmerIntensity > 0.08 && twinkle > 0.55) {
          // Soft golden starlight halo on twinkling nodes
          const grad = ctx.createRadialGradient(x, y, 0, x, y, drawRadius * 4.2);
          grad.addColorStop(0, `rgba(247, 232, 190, ${(shimmerIntensity * 0.48 * twinkle).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(214, 182, 109, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, drawRadius * 4.2, 0, Math.PI * 2);
          ctx.fill();
        }

        if (p.tone === 'gold' || shimmerIntensity > 0.25) {
          ctx.fillStyle = `rgba(240, 221, 169, ${alpha.toFixed(3)})`;
        } else if (p.tone === 'champagne') {
          ctx.fillStyle = `rgba(214, 182, 109, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(153, 155, 163, ${(alpha * 0.85).toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(x, y, drawRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      animFrameId = window.requestAnimationFrame(render);
    };

    animFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
};
