/** Two ridgelines in a square: the company's mark until the client supplies a logo. */
export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="brand__mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="6" fill="currentColor" />
      <path d="M6 23 L13 11 L17.5 18.5 L20.5 14 L26 23 Z" fill="none" stroke="#f7f5f1" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
