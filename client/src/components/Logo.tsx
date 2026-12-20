// A washer door with water in it.
export function Logo() {
  return (
    <span className="flex items-center gap-2 font-heading text-2xl leading-none font-bold">
      <svg viewBox="0 0 32 32" className="size-8 fill-primary" aria-hidden>
        <circle cx="16" cy="16" r="16" />
        <circle cx="16" cy="16" r="12" className="fill-card" />
        <path d="M6.7 16C9 12.5 13 12.5 16 15S23 18 25.3 15.2A9.3 9.3 0 0 1 6.7 16Z" />
      </svg>
      Washdeck
    </span>
  );
}
