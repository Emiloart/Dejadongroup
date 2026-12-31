"use client";

import { Menu, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

export function WorkspaceMenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  return (
    <div
      className="min-w-0"
      onKeyDown={(event) => {
        if (open && event.key === "Escape" && !(event.target as HTMLElement).closest("dialog")) {
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-controls={id}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center gap-3 rounded-card px-4 py-3 text-left text-sm font-semibold hover:bg-white/10 lg:hidden"
      >
        {open ? <X aria-hidden="true" size={21} /> : <Menu aria-hidden="true" size={21} />}
        <span className="shrink-0 whitespace-nowrap">{open ? "Close menu" : "Menu"}</span>
        <span className="ml-auto min-w-0 text-right text-orange-100">{label}</span>
      </button>
      <div
        id={id}
        className={open ? "block" : "hidden lg:block"}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a[href]")) setOpen(false);
        }}
      >
        {children}
      </div>
    </div>
  );
}
