import { cn } from "@/lib/utils";

interface Props<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}

export function Segments<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-full gap-1 rounded-xl border border-line bg-ink p-1 sm:inline-flex sm:w-auto"
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            "min-h-11 flex-1 rounded-lg px-4 font-semibold transition-colors",
            option === value ? "bg-azure text-ink" : "text-mist hover:bg-line hover:text-white",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
