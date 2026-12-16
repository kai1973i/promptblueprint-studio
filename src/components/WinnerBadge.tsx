import { Trophy } from 'lucide-react';
import type { LabWinner } from '../types';
import { cx } from '../lib/utils';

const WINNER_STYLES: Record<LabWinner, string> = {
  A: 'border-blue-200 bg-blue-50 text-blue-800',
  B: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  tie: 'border-stone-300 bg-stone-100 text-stone-700',
};

const WINNER_LABELS: Record<LabWinner, string> = {
  A: 'A gewinnt',
  B: 'B gewinnt',
  tie: 'Unentschieden',
};

export function winnerBadgeLabel(winner: LabWinner): string {
  return WINNER_LABELS[winner];
}

interface WinnerBadgeProps {
  winner: LabWinner;
  className?: string;
}

/** Small colored result chip shared by lab overview and run list. */
export function WinnerBadge({ winner, className }: WinnerBadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
        WINNER_STYLES[winner],
        className,
      )}
    >
      {winner !== 'tie' && <Trophy size={11} strokeWidth={2.2} />}
      {WINNER_LABELS[winner]}
    </span>
  );
}
