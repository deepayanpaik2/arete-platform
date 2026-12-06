import React from 'react';

export function AreteEmblem({
  className = 'w-8 h-8',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="21"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.35"
      />
      <circle
        cx="24"
        cy="24"
        r="16"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="2 3"
        strokeOpacity="0.45"
      />
      {/* Classical Delta / Pediment + Meridian Pillar */}
      <path
        d="M24 9L37 35H11L24 9Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 27.5H30.5"
        stroke="var(--accent-bronze)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="24" cy="19.5" r="2.2" fill="var(--accent-bronze)" />
    </svg>
  );
}
