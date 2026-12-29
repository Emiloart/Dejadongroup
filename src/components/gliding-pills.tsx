"use client";

import { useLayoutEffect, useRef } from "react";

type Props = {
  name: string;
  legend: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function GlidingPills({ name, legend, options, value, onChange, disabled }: Props) {
  const group = useRef<HTMLFieldSetElement>(null);
  const previous = useRef<HTMLSpanElement | null>(null);
  const animation = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const pill = group.current?.querySelector<HTMLSpanElement>("input:checked + span");
    if (!pill) return;
    // Both positions come from the current layout, so wrapped rows and resized text work too.
    const from = previous.current?.getBoundingClientRect();
    previous.current = pill;
    animation.current?.cancel();
    if (!from?.width || !pill.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = pill.getBoundingClientRect();
    if (!to.width || !to.height) return;
    animation.current = pill.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` },
      { transform: "none" }
    ], { duration: 290, easing: "cubic-bezier(.2,.8,.2,1)" });
  }, [value]);

  return (
    <fieldset ref={group} disabled={disabled} className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="relative isolate flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="relative flex min-h-11 cursor-pointer items-center rounded-full bg-stone-100 px-4 py-2 text-sm font-semibold text-forest hover:bg-stone-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
            <input type="radio" className="peer sr-only" name={name} value={option.value}
              checked={value === option.value} onChange={() => onChange(option.value)} />
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] origin-top-left rounded-full bg-[#ffb461] opacity-0 peer-checked:opacity-100" />
            <span className="relative z-10 peer-checked:forced-colors:underline">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
