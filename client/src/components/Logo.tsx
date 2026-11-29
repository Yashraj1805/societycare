import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('h-9 w-9', className)} aria-hidden>
      <defs>
        <linearGradient id="sc-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3D74FF" />
          <stop offset="1" stopColor="#1D42B2" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#sc-g)" />
      <path d="M11 29V17.2L20 10l9 7.2V29" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M15.4 22.6l3.3 3.3 6-6.6" fill="none" stroke="#7CF0C4" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ dark, className, sub }: { dark?: boolean; className?: string; sub?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <div className="leading-tight">
        <div className={cn('font-display text-[17px] font-extrabold tracking-tight', dark ? 'text-white' : 'text-ink')}>
          Society<span className={dark ? 'text-[#7CF0C4]' : 'text-brand-600'}>Care</span>
        </div>
        {sub && <div className={cn('text-[10.5px] font-medium', dark ? 'text-navy-400' : 'text-ink-mute')}>Maintenance, managed.</div>}
      </div>
    </div>
  );
}
