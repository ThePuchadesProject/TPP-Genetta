import { useLayoutEffect, useRef, useState } from 'react';
import type { ProfileAvatarIcon } from '../../shared/types.js';

type ProfileAvatarProps = {
  name: string;
  color: string;
  icon: ProfileAvatarIcon;
  imageDataUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

function ProfileInitialSvg({ initial }: { initial: string }) {
  const textRef = useRef<SVGTextElement | null>(null);
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    try {
      const box = el.getBBox();
      if (box.width > 0 && box.height > 0) {
        const dx = 16 - (box.x + box.width / 2);
        const dy = 16 - (box.y + box.height / 2);
        setOffset({ dx, dy });
      }
    } catch {
      // Ignore if SVG is detached or unmeasurable
    }
  }, [initial]);

  return (
    <svg
      viewBox="0 0 32 32"
      width="100%"
      height="100%"
      className="profile-avatar-initial-svg"
      aria-hidden="true"
    >
      <text
        ref={textRef}
        x="16"
        y="16"
        textAnchor="middle"
        dominantBaseline="central"
        transform={`translate(${offset.dx}, ${offset.dy})`}
        fill="currentColor"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        fontSize="17"
        fontWeight="700"
      >
        {initial}
      </text>
    </svg>
  );
}

const AVATAR_ICON_SIZES: Record<'sm' | 'md' | 'lg', number> = {
  sm: 15,
  md: 22,
  lg: 34,
};

function renderAvatarGlyph(icon: ProfileAvatarIcon, name: string, size: 'sm' | 'md' | 'lg') {
  const px = AVATAR_ICON_SIZES[size];
  switch (icon) {
    case 'tv':
      return (
        <svg viewBox="0 0 24 24" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <polyline points="17 2 12 7 7 2" />
        </svg>
      );
    case 'film':
      return (
        <svg viewBox="0 0 24 24" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
          <line x1="7" y1="2" x2="7" y2="22" />
          <line x1="17" y1="2" x2="17" y2="22" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <line x1="2" y1="7" x2="7" y2="7" />
          <line x1="2" y1="17" x2="7" y2="17" />
          <line x1="17" y1="17" x2="22" y2="17" />
          <line x1="17" y1="7" x2="22" y2="7" />
        </svg>
      );
    case 'gamepad':
      return (
        <svg viewBox="0 0 24 24" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="6" y1="12" x2="10" y2="12" />
          <line x1="8" y1="10" x2="8" y2="14" />
          <line x1="15" y1="13" x2="15.01" y2="13" />
          <line x1="18" y1="11" x2="18.01" y2="11" />
          <rect x="2" y="6" width="20" height="12" rx="4" />
        </svg>
      );
    case 'music':
      return (
        <svg viewBox="0 0 24 24" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 24 24" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 24 24" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'smile':
      return (
        <svg viewBox="0 0 24 24" width={px} height={px} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M8 14s1.5 2 4 2 4-2 4-2" />
          <line x1="9" y1="9" x2="9.01" y2="9" />
          <line x1="15" y1="9" x2="15.01" y2="9" />
        </svg>
      );
    case 'initials':
    default: {
      const initial = name.trim().slice(0, 1).toUpperCase() || '?';
      return <ProfileInitialSvg initial={initial} />;
    }
  }
}

export default function ProfileAvatar({
  name,
  color,
  icon,
  imageDataUrl,
  size = 'md',
}: ProfileAvatarProps) {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#E14C79';
  const hasPhoto =
    typeof imageDataUrl === 'string' &&
    /^data:image\/(png|jpeg|webp);base64,/.test(imageDataUrl);
  return (
    <span
      className={`profile-avatar-comp profile-avatar-${size}`}
      style={{ backgroundColor: safeColor }}
      aria-hidden="true"
    >
      {hasPhoto ? (
        <img src={imageDataUrl} alt="" className="profile-avatar-img" />
      ) : (
        renderAvatarGlyph(icon, name, size)
      )}
    </span>
  );
}
