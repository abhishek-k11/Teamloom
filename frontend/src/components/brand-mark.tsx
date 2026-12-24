/** Teamloom logo: two threads woven over and under each other. Keep in step with app/icon.svg. */
export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#3F449C" />
      <g fill="#F2B33D">
        <rect x="5" y="9" width="22" height="5" rx="1.5" />
        <rect x="5" y="18" width="22" height="5" rx="1.5" />
      </g>
      <g fill="#fff">
        <rect x="9" y="5" width="5" height="12" rx="1.5" />
        <rect x="9" y="24.5" width="5" height="2.5" rx="1" />
        <rect x="18" y="5" width="5" height="2.5" rx="1" />
        <rect x="18" y="15.5" width="5" height="11.5" rx="1.5" />
      </g>
    </svg>
  );
}
