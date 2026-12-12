import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils/cn";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortKey?: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  basePath: string;
  queryParams?: Record<string, string | undefined>;
  page?: number;
  totalPages?: number;
  totalItems?: number;
  sort?: string;
  order?: "asc" | "desc";
}

function buildQueryHref(
  basePath: string,
  current: Record<string, string | undefined>,
  overrides: Record<string, string | number | undefined>,
): string {
  const params = new URLSearchParams();
  const merged = { ...current, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value !== undefined && String(value).trim() !== "") {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyTitle = "Belum ada data",
  emptyDescription = "Data sesuai filter akan tampil di sini.",
  basePath,
  queryParams = {},
  page = 1,
  totalPages = 1,
  totalItems,
  sort,
  order = "desc",
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border-subtle bg-slate-50 text-xs text-ink-500">
            <tr>
              {columns.map((column) => {
                const isSorted = Boolean(column.sortKey && sort === column.sortKey);
                const nextOrder =
                  isSorted && order === "desc" ? "asc" : "desc";
                return (
                  <th
                    key={column.key}
                    className={cn(
                      "px-4 py-3 font-semibold",
                      column.align === "right" && "text-right",
                    )}
                  >
                    {column.sortKey ? (
                      <Link
                        href={buildQueryHref(basePath, queryParams, {
                          sort: column.sortKey,
                          order: nextOrder,
                          page: 1,
                        })}
                        className="inline-flex items-center gap-1 hover:text-ink-900"
                      >
                        <span>{column.header}</span>
                        {isSorted ? (
                          order === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                        )}
                      </Link>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle bg-white">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-slate-50/70">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-3 align-top",
                      column.align === "right" && "text-right",
                    )}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(totalPages > 1 || totalItems !== undefined) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-slate-50/60 px-4 py-2.5 text-xs text-ink-500">
          <span>
            Halaman {page} dari {totalPages}
            {totalItems !== undefined ? ` (${totalItems} data)` : ""}
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              {page > 1 ? (
                <Link
                  href={buildQueryHref(basePath, queryParams, { page: page - 1 })}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-2.5 font-medium text-ink-700 hover:bg-slate-100"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </Link>
              ) : (
                <span className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-slate-100 px-2.5 text-ink-500 opacity-60">
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </span>
              )}
              {page < totalPages ? (
                <Link
                  href={buildQueryHref(basePath, queryParams, { page: page + 1 })}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-2.5 font-medium text-ink-700 hover:bg-slate-100"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <span className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-slate-100 px-2.5 text-ink-500 opacity-60">
                  <span>Berikutnya</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
