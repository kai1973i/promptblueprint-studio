import { cx } from '../lib/utils';

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export function Logo({ compact = false, className }: LogoProps) {
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-lime text-ink shadow-[inset_0_-2px_0_rgba(16,25,21,0.16)]">
        <span className="font-display -mt-0.5 text-[27px] font-bold leading-none">P</span>
        <span className="absolute bottom-[7px] right-[7px] h-1.5 w-1.5 rounded-full bg-accent ring-2 ring-lime" />
      </div>
      {!compact && (
        <div className="leading-none">
          <p className="text-[15px] font-extrabold tracking-[-0.025em] text-cream">
            PromptBlueprint
          </p>
          <p className="mt-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.3em] text-lime/80">
            Studio
          </p>
        </div>
      )}
    </div>
  );
}
