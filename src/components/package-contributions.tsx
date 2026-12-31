import { packageMoney, type PackageFrequency } from "@/lib/food-packages";

export function PackageContributions({ rates, frequency, percent, started = false, enrolled = false }: {
  rates: Record<PackageFrequency, number> | null;
  frequency: PackageFrequency;
  percent: number;
  started?: boolean;
  enrolled?: boolean;
}) {
  const progress = started && percent === 0 ? "<1%" : `${percent}%`;
  return (
    <div className="min-w-0 space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2 text-sm font-semibold text-forest">
          <span>Payment progress</span>
          <span className="tabular-nums">{progress}</span>
        </div>
        <progress aria-label="Payment progress" aria-valuetext={progress} value={percent} max={100}
          className="mt-2 block h-2.5 w-full overflow-hidden rounded-full accent-agriculture [&::-webkit-progress-bar]:bg-stone-100 [&::-webkit-progress-value]:bg-agriculture" />
      </div>
      {rates && <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2 sm:gap-3">
        {(["daily", "monthly"] as const).map((value) => {
          const selected = value === frequency;
          return (
            <div key={value} className={`rounded-xl border px-3 py-3 ${selected ? "border-forest bg-forest text-white" : "border-stone-200 bg-white text-stone-600"}`}>
              <dt className="text-xs font-semibold capitalize">{value}</dt>
              <dd className="mt-1 text-base font-bold tabular-nums sm:text-lg">{packageMoney(rates[value])}</dd>
              <dd className="mt-1 text-xs">{selected ? "Selected plan" : enrolled ? "Estimate" : "Other option"}</dd>
            </div>
          );
        })}
      </dl>}
    </div>
  );
}
