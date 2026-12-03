/** Pressure-gauge mark used in the top bar and on the login page. */
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-800 text-white shadow-sm ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-3/5 w-3/5"
      >
        <path d="M4.5 16.5a8.5 8.5 0 1 1 15 0" strokeLinecap="round" />
        <path d="M12 13.5 15.5 8" strokeLinecap="round" />
        <circle cx="12" cy="13.5" r="1.6" fill="currentColor" stroke="none" />
        <path d="M8 19.5h8" strokeLinecap="round" />
      </svg>
    </span>
  );
}
