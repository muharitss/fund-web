"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  defaultTabId?: string;
  value?: string;
  onValueChange?: (id: string) => void;
  className?: string;
}

export function Tabs({
  items,
  defaultTabId,
  value,
  onValueChange,
  className,
}: TabsProps) {
  const [internalId, setInternalId] = useState(
    defaultTabId ?? items[0]?.id ?? "",
  );
  const activeId = value ?? internalId;

  function selectTab(id: string) {
    if (value === undefined) setInternalId(id);
    onValueChange?.(id);
  }

  const activeItem = items.find((item) => item.id === activeId) ?? items[0];

  return (
    <div className={cn("w-full", className)}>
      <div
        role="tablist"
        className="flex gap-1 rounded-lg bg-slate-100 p-1"
      >
        {items.map((item) => {
          const isActive = item.id === activeItem?.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectTab(item.id)}
              className={cn(
                "min-h-11 flex-1 rounded-md px-3 text-sm font-medium transition-colors",
                isActive
                  ? "bg-white text-ink-900 shadow-xs"
                  : "text-ink-500 hover:text-ink-900",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {activeItem && (
        <div role="tabpanel" className="mt-3">
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
