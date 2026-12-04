import { useId } from 'react';

type LotusSealProps = Readonly<{
  className?: string;
  /** Accessible name; omit when the seal sits next to the "SS Lotus" wordmark. */
  title?: string;
}>;

// Shared petal geometry on a 24-unit grid; the lotus base sits at y=16.
const petals = {
  center: 'M12 3.5c2.6 3 2.6 8.6 0 12.5-2.6-3.9-2.6-9.5 0-12.5Z',
  midLeft: 'M12 16c-3.6-.4-6-3.4-5.6-7.6 2.6 1 4.7 3.6 5.6 7.6Z',
  midRight: 'M12 16c3.6-.4 6-3.4 5.6-7.6-2.6 1-4.7 3.6-5.6 7.6Z',
  outerLeft: 'M12 16c-4.4.6-8.3-1.4-9.4-4.6 3.2-.4 6.6 1.3 9.4 4.6Z',
  outerRight: 'M12 16c4.4.6 8.3-1.4 9.4-4.6-3.2-.4-6.6 1.3-9.4 4.6Z',
} as const;

/**
 * The "Tử kim" brand seal: cream disc, deep-green and gold rings, green leaves,
 * aubergine petals and a gold-lit core. The colours are artwork, not UI tokens.
 */
export function LotusSeal({ className, title }: LotusSealProps) {
  const id = useId();
  const petalGradient = `${id}-petal`;
  const coreGradient = `${id}-core`;
  const leafGradient = `${id}-leaf`;
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={petalGradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8e7091" /><stop offset="1" stopColor="#432c45" /></linearGradient>
        <linearGradient id={coreGradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f1dcb0" /><stop offset=".5" stopColor="#b98f63" /><stop offset="1" stopColor="#5a3d55" /></linearGradient>
        <linearGradient id={leafGradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3e6e5a" /><stop offset="1" stopColor="#14332a" /></linearGradient>
      </defs>
      <circle cx="12" cy="12" r="11.6" fill="#f1e7d3" />
      <circle cx="12" cy="12" r="11" fill="none" stroke="#173b30" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="9.9" fill="none" stroke="#a07138" strokeWidth=".6" />
      <circle cx="12" cy="12" r="9.15" fill="none" stroke="#a07138" strokeWidth=".25" opacity=".7" />
      <g transform="translate(12 11) scale(.74) translate(-12 -10)" stroke="#c89a5a" strokeWidth=".4" strokeLinejoin="round">
        <path d={petals.outerLeft} fill={`url(#${leafGradient})`} />
        <path d={petals.outerRight} fill={`url(#${leafGradient})`} />
        <path d={petals.midLeft} fill={`url(#${petalGradient})`} />
        <path d={petals.midRight} fill={`url(#${petalGradient})`} />
        <path d={petals.center} fill={`url(#${coreGradient})`} />
      </g>
      <path d="M8.4 17.9h7.2" stroke="#a07138" strokeWidth=".55" strokeLinecap="round" />
    </svg>
  );
}

/** Outline lotus for watermarks and decorative marks; inherits `currentColor`. */
export function LotusIcon({ className }: Readonly<{ className?: string }>) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={petals.center} />
      <path d={petals.midLeft} />
      <path d={petals.midRight} />
      <path d={petals.outerLeft} />
      <path d={petals.outerRight} />
    </svg>
  );
}
