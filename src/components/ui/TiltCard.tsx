import { useReducedMotion } from 'framer-motion';
import type { HTMLAttributes, ReactNode } from 'react';
import { useState } from 'react';
import { cn } from '../../lib/utils';

interface TiltCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  maxTilt?: number;
  highlight?: boolean;
}

/**
 * Lightweight GPU-accelerated CSS 3D perspective card.
 * Automatically disables pointer tilt under prefers-reduced-motion or coarse touch pointers.
 */
export function TiltCard({
  children,
  className,
  maxTilt = 5,
  highlight = true,
  ...props
}: TiltCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * maxTilt * 2;
    const rx = (0.5 - py) * maxTilt * 2;

    setTilt({ rx, ry, gx: px * 100, gy: py * 100, active: true });
  };

  const handleMouseLeave = () => {
    if (tilt.active) {
      setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
    }
  };

  return (
    <div className={cn('perspective-1200', className)} {...props}>
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          prefersReducedMotion
            ? undefined
            : {
                transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
              }
        }
        className="preserve-3d relative h-full w-full transform-gpu transition-transform duration-200 ease-out"
      >
        {highlight && tilt.active && !prefersReducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-2xl transition-opacity duration-200"
            style={{
              background: `radial-gradient(420px circle at ${tilt.gx}% ${tilt.gy}%, rgba(99, 102, 241, 0.12), transparent 60%)`,
            }}
          />
        )}
        {children}
      </div>
    </div>
  );
}
