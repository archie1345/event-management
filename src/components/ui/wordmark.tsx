import Link from "next/link";

export function Wordmark() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight"
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6 5h23l-6 16a11 11 0 0 1-20-1l6-3a5 5 0 0 0 9 1l3-7H4z"
          fill="currentColor"
        />
        <path d="M3 13h12l-2 4H1z" fill="#5498ee" />
      </svg>
      Joonbi
    </Link>
  );
}
