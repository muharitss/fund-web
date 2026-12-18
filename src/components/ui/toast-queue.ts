export type ToastVariant = "info" | "success" | "error";

export interface ToastInput {
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
}

export interface ToastItem extends Required<ToastInput> {
  id: string;
}

export const MAX_TOASTS = 3;

export interface EnqueueToastResult {
  items: ToastItem[];
  replacedId: string | null;
  evictedIds: string[];
}

export function enqueueToast(
  prev: ToastItem[],
  next: ToastItem,
  maxToasts = MAX_TOASTS,
): EnqueueToastResult {
  const normalizedMessage = next.message.trim();
  const normalizedNext: ToastItem = {
    ...next,
    message: normalizedMessage,
  };

  const duplicate = prev.find(
    (item) =>
      item.variant === normalizedNext.variant &&
      item.message.trim() === normalizedMessage,
  );

  if (duplicate) {
    const items = prev.map((item) =>
      item.id === duplicate.id ? normalizedNext : item,
    );
    return { items, replacedId: duplicate.id, evictedIds: [] };
  }

  const combined = [...prev, normalizedNext];
  const overflow = Math.max(0, combined.length - Math.max(1, maxToasts));
  if (overflow === 0) {
    return { items: combined, replacedId: null, evictedIds: [] };
  }

  return {
    items: combined.slice(overflow),
    replacedId: null,
    evictedIds: combined.slice(0, overflow).map((item) => item.id),
  };
}
