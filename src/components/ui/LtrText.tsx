'use client';

import React from 'react';

export interface LtrTextProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
}

export function LtrText({ children, className, ...props }: LtrTextProps) {
  return (
    <bdi
      dir="ltr"
      className={`bidi-ltr-isolate inline-block ${className || ''}`}
      {...props}
    >
      {children}
    </bdi>
  );
}

export function LtrCustomTag({ as: Component = 'bdi', children, className, ...props }: LtrTextProps & { as?: React.ElementType }) {
  return (
    <Component
      dir="ltr"
      className={`bidi-ltr-isolate inline-block ${className || ''}`}
      {...props}
    >
      {children}
    </Component>
  );
}

export const BIDI_LTR_INPUT_PROPS = {
  dir: 'ltr' as const,
};
