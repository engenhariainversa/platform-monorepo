"use client";

import { useEffect, useState } from "react";

/**
 * A colour value (HEX, RGB, CMYK) that copies itself on click. The value is
 * the button's text, so it still reads and selects normally without JS.
 */
export function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(
          () => setCopied(true),
          () => undefined,
        );
      }}
      className="group flex w-full items-baseline justify-between gap-md rounded-md px-sm py-xs text-left transition-colors hover:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      aria-label={`Copiar ${label} ${value}`}
    >
      <span className="text-sm opacity-75">{label}</span>
      <span className="font-code text-sm tabular-nums">
        {value}
        <span aria-live="polite" className="ml-sm text-xs font-body">
          {copied ? "copiado" : ""}
        </span>
      </span>
    </button>
  );
}
