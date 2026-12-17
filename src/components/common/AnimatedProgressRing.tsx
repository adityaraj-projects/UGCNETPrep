import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';

interface AnimatedProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  className?: string;
  trackColorClassName?: string;
  accent?: 'indigo' | 'cyan' | 'emerald';
}

export function AnimatedProgressRing({
  value,
  size = 104,
  strokeWidth = 9,
  label,
  sublabel,
  className,
  trackColorClassName = 'stroke-slate-200 dark:stroke-slate-800',
  accent = 'indigo',
}: AnimatedProgressRingProps) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    accent === 'cyan'
      ? '#06B6D4'
      : accent === 'emerald'
        ? '#10B981'
        : '#4F46E5';

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label ?? 'Progress'}: ${Math.round(clamped)}%`}
    >
      <svg width={size} height={size} className="-rotate-90 transform-gpu">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackColorClassName}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={prefersReducedMotion ? { strokeDashoffset: targetOffset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-lg font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
          {Math.round(clamped)}%
        </span>
        {sublabel && (
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
