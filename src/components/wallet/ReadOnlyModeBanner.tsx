'use client';

import React from 'react';
import { Eye } from 'lucide-react';

interface ReadOnlyModeBannerProps {
  isReadOnly: boolean;
}

export function ReadOnlyModeBanner({ isReadOnly }: ReadOnlyModeBannerProps) {
  if (!isReadOnly) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-2 bg-amber-500/10 border border-amber-500/30 px-4 py-2 text-sm text-amber-800 dark:text-amber-200 rounded-lg mb-4"
      data-testid="read-only-banner"
    >
      <div className="flex items-center gap-2">
        <Eye className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
        <span>
          <strong>Read-Only Mode:</strong> You are inspecting balances and activity. Transaction signing is disabled.
        </span>
      </div>
    </div>
  );
}
