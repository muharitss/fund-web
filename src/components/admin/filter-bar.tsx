import Link from "next/link";
import { Search } from "lucide-react";

export interface FilterSelectField {
  name: string;
  label: string;
  value?: string;
  options: Array<{ value: string; label: string }>;
}

export interface FilterDateField {
  name: string;
  label: string;
  value?: string;
}

export interface FilterBarProps {
  actionPath: string;
  searchName?: string;
  searchPlaceholder?: string;
  searchValue?: string;
  selects?: FilterSelectField[];
  dates?: FilterDateField[];
  hiddenFields?: Record<string, string>;
  resetHref?: string;
}

export function FilterBar({
  actionPath,
  searchName = "q",
  searchPlaceholder = "Cari...",
  searchValue = "",
  selects = [],
  dates = [],
  hiddenFields,
  resetHref,
}: FilterBarProps) {
  return (
    <form
      action={actionPath}
      method="GET"
      className="flex flex-wrap items-end gap-2.5 rounded-xl border border-border-subtle bg-white p-3"
    >
      {hiddenFields &&
        Object.entries(hiddenFields).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
      <div className="min-w-[200px] flex-1">
        <label className="mb-1 block text-[11px] font-medium text-ink-500">
          Pencarian
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500"
            aria-hidden="true"
          />
          <input
            type="search"
            name={searchName}
            defaultValue={searchValue}
            placeholder={searchPlaceholder}
            className="min-h-10 w-full rounded-lg border border-border-subtle bg-white pr-3 pl-9 text-sm text-ink-900 focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {selects.map((select) => (
        <div key={select.name} className="min-w-[150px]">
          <label className="mb-1 block text-[11px] font-medium text-ink-500">
            {select.label}
          </label>
          <select
            name={select.name}
            defaultValue={select.value ?? ""}
            className="min-h-10 w-full rounded-lg border border-border-subtle bg-white px-3 text-sm text-ink-900 focus:border-primary focus:outline-none"
          >
            {select.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ))}

      {dates.map((dateField) => (
        <div key={dateField.name} className="min-w-[140px]">
          <label className="mb-1 block text-[11px] font-medium text-ink-500">
            {dateField.label}
          </label>
          <input
            type="date"
            name={dateField.name}
            defaultValue={dateField.value ?? ""}
            className="min-h-10 w-full rounded-lg border border-border-subtle bg-white px-3 text-sm text-ink-900 focus:border-primary focus:outline-none"
          />
        </div>
      ))}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
        >
          Terapkan
        </button>
        {resetHref && (
          <Link
            href={resetHref}
            className="inline-flex min-h-10 items-center rounded-lg border border-border-subtle bg-white px-3 text-xs font-medium text-ink-700 hover:bg-slate-50"
          >
            Reset
          </Link>
        )}
      </div>
    </form>
  );
}
