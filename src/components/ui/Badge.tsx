import React from 'react';

type Tone = 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate' | 'sky';

const toneStyles: Record<Tone, string> = {
  emerald:
    'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30',
  amber:
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-500/30',
  indigo:
    'bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-500/30',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-500/30',
  slate:
    'bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40',
};

const statusToneMap: Record<string, Tone> = {
  Active: 'emerald',
  Present: 'emerald',
  Paid: 'emerald',
  Graded: 'emerald',
  Passed: 'emerald',

  Late: 'amber',
  Partial: 'amber',
  'On Leave': 'amber',
  Pending: 'amber',
  Upcoming: 'sky',
  Scheduled: 'sky',
  Completed: 'indigo',
  Sabbatical: 'indigo',
  Excused: 'sky',

  Absent: 'rose',
  Overdue: 'rose',
  Failed: 'rose',
  Inactive: 'slate',
  Archived: 'slate',
  Graduated: 'indigo',
};

export const Badge: React.FC<{ label: string; tone?: Tone; className?: string }> = ({
  label,
  tone,
  className = '',
}) => {
  const resolved = tone || statusToneMap[label] || 'slate';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${toneStyles[resolved]} ${className}`}
    >
      {label}
    </span>
  );
};
