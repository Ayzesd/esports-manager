import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from '../services/exportService';

interface PlayerIdentifierBadgeProps {
  label: string;
  value?: string;
}

export const PlayerIdentifierBadge: React.FC<PlayerIdentifierBadgeProps> = ({
  label,
  value,
}) => {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | null>(null);
  const identifier = value?.trim() || '';

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  const handleCopy = async () => {
    const copied = await copyToClipboard(identifier);
    setCopyState(copied ? 'copied' : 'failed');
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (copied) {
      timer.current = window.setTimeout(() => setCopyState('idle'), 1500);
    }
  };

  return (
    <span
      className="inline-flex min-w-0 items-center gap-1 rounded border border-accent-700/50 bg-accent-tint-15 px-2 py-1 text-[11px] text-accent-200"
      title={copyState === 'failed' ? `${label} panoya kopyalanamadı` : undefined}
    >
      <span className="shrink-0 font-medium">{label}:</span>
      <span className="min-w-0 truncate font-mono">{identifier || 'Belirtilmedi'}</span>
      {identifier && (
        <button
          type="button"
          onClick={() => void handleCopy()}
          className={`inline-flex shrink-0 items-center justify-center rounded p-0.5 transition-colors ${
            copyState === 'copied'
              ? 'text-emerald-400'
              : copyState === 'failed'
                ? 'text-rose-400'
                : 'text-accent-300 hover:bg-accent-tint-15 hover:text-white'
          }`}
          title={
            copyState === 'copied'
              ? 'Kopyalandı'
              : copyState === 'failed'
                ? 'Kopyalanamadı'
                : `${label} kopyala`
          }
          aria-label={copyState === 'copied' ? `${label} kopyalandı` : `${label} kopyala`}
        >
          {copyState === 'copied' ? (
            <Check className="h-3 w-3" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </button>
      )}
    </span>
  );
};
