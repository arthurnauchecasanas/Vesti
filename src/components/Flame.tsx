import { useId } from 'react';
import type { FlameStyle } from '../services/streak/streak';
import { cx } from '../lib/util';

/**
 * The series flame. Its colour always comes from the app theme (the user's favourite colour):
 * deep accent at the edges, full colour in the body, a light core. Out = neutral grey.
 * The unlocked styles only change its shape and effects.
 */
export function Flame({ size = 28, state = 'lit', style = 'classique', pop = false, title }: {
  size?: number; state?: 'lit' | 'waiting' | 'out'; style?: FlameStyle; pop?: boolean; title?: string;
}) {
  const id = useId().replace(/:/g, '');
  const body = `url(#fb${id})`, core = `url(#fc${id})`;
  const main = 'M16 2.5c1.4 5.2 8.6 9 8.6 19.2C24.6 30.6 20.8 37 16 37S7.4 30.6 7.4 21.7c0-5 2.6-8 4.4-10.2.3 2.8 1.2 4.6 2.6 5.3-.5-5 .1-9.6 1.6-14.3Z';
  const inner = 'M16 19.5c.8 3.3 4.8 5.2 4.8 10 0 3.6-2.1 6-4.8 6s-4.8-2.4-4.8-6c0-2.7 1.5-4.3 2.6-5.4.3 1.5.8 2.3 1.5 2.6-.3-2.5-.1-4.9.7-7.2Z';
  return (
    <svg className={cx('flame', state, `fs-${style}`, pop && 'pop')} width={size} height={size * 1.25} viewBox="-2 -2 36 42"
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`fb${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" className="fl-edge" />
          <stop offset=".45" className="fl-body" />
          <stop offset="1" className="fl-tip" />
        </linearGradient>
        <radialGradient id={`fc${id}`} cx=".5" cy=".75" r=".6">
          <stop offset="0" className="fl-core-hi" />
          <stop offset="1" className="fl-core" />
        </radialGradient>
      </defs>
      {style === 'halo' && <circle className="fl-halo" cx="16" cy="24" r="16.5" fill="none" strokeWidth="1.6" />}
      <g className="fl-shape">
        {style === 'double' && <path d={main} fill={body} opacity=".55" transform="translate(-5.5 7) scale(.75)" />}
        {style === 'couronne' && <>
          <path d={main} fill={body} transform="translate(-4 9) scale(.62) rotate(-14 16 37)" />
          <path d={main} fill={body} transform="translate(16 9) scale(.62) rotate(14 16 37)" />
        </>}
        <path d={main} fill={body} />
        <path d={inner} fill={core} />
      </g>
      {style === 'braise' && <g className="fl-embers">
        <circle cx="6" cy="14" r="1.3" /><circle cx="26" cy="10" r="1.1" /><circle cx="24" cy="4" r=".9" />
      </g>}
      {style === 'eclat' && <g className="fl-sparks">
        <path d="M3 6l.9 2.1L6 9l-2.1.9L3 12l-.9-2.1L0 9l2.1-.9Z" /><path d="M28 1l.7 1.6 1.6.7-1.6.7L28 5.6l-.7-1.6-1.6-.7 1.6-.7Z" />
        <path d="M29.5 20l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6Z" />
      </g>}
    </svg>
  );
}
