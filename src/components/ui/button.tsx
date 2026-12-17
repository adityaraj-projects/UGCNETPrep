import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 shadow-xs hover:shadow-md hover:shadow-indigo-500/20',
        navy: 'bg-slate-900 text-white hover:bg-indigo-950 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 shadow-xs',
        outline:
          'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/75 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700/80 dark:hover:bg-slate-800 dark:hover:text-white',
        ghost:
          'text-slate-600 hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100',
        subtle:
          'bg-indigo-50 text-indigo-700 hover:bg-indigo-100/90 hover:text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950',
        destructive:
          'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'min-h-[40px] rounded-lg px-3.5 text-xs sm:h-8 sm:min-h-[32px] sm:rounded-md sm:px-3',
        lg: 'h-11 rounded-lg px-6 text-base',
        icon: 'h-10 w-10 sm:h-9 sm:w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...(asChild ? {} : { type })}
      {...props}
    />
  );
}
