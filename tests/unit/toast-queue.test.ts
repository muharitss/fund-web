import { describe, expect, it } from "vitest";
import { enqueueToast, MAX_TOASTS, type ToastItem } from "@/components/ui/toast-queue";
import {
  checkOrganizerProfileSaveRateLimit,
  checkOrganizerVerificationSubmitRateLimit,
  MemoryRateLimitStore,
} from "@/lib/utils/rate-limit";

function makeToast(
  id: string,
  message: string,
  variant: ToastItem["variant"] = "info",
): ToastItem {
  return { id, message, variant, durationMs: 3500 };
}

describe("enqueueToast", () => {
  it("deduplicates identical variant and trimmed message without increasing count", () => {
    const initial = [
      makeToast("t1", "Profil organizer berhasil disimpan.", "success"),
    ];

    const res = enqueueToast(
      initial,
      makeToast("t2", "  Profil organizer berhasil disimpan.  ", "success"),
    );

    expect(res.items).toHaveLength(1);
    expect(res.items[0]?.id).toBe("t2");
    expect(res.items[0]?.message).toBe("Profil organizer berhasil disimpan.");
    expect(res.replacedId).toBe("t1");
    expect(res.evictedIds).toEqual([]);
  });

  it("keeps separate items when variant differs for the same message", () => {
    const initial = [makeToast("t1", "Status diperbarui.", "info")];

    const res = enqueueToast(
      initial,
      makeToast("t2", "Status diperbarui.", "success"),
    );

    expect(res.items).toHaveLength(2);
    expect(res.replacedId).toBeNull();
    expect(res.evictedIds).toEqual([]);
  });

  it("enforces MAX_TOASTS and evicts oldest items", () => {
    let queue: ToastItem[] = [];
    for (let i = 1; i <= MAX_TOASTS; i += 1) {
      queue = enqueueToast(queue, makeToast(`t${i}`, `Pesan ${i}`)).items;
    }

    const res = enqueueToast(queue, makeToast("t4", "Pesan 4"));

    expect(res.items.map((item) => item.id)).toEqual(["t2", "t3", "t4"]);
    expect(res.replacedId).toBeNull();
    expect(res.evictedIds).toEqual(["t1"]);
  });
});

describe("organizer action rate limits", () => {
  it("limits profile save attempts per user and ip", async () => {
    const store = new MemoryRateLimitStore();

    for (let i = 0; i < 15; i += 1) {
      const res = await checkOrganizerProfileSaveRateLimit("u1", "127.0.0.1", store);
      expect(res.allowed).toBe(true);
    }

    const blocked = await checkOrganizerProfileSaveRateLimit("u1", "127.0.0.1", store);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("limits verification submit attempts per user and ip", async () => {
    const store = new MemoryRateLimitStore();

    for (let i = 0; i < 10; i += 1) {
      const res = await checkOrganizerVerificationSubmitRateLimit("u1", "127.0.0.1", store);
      expect(res.allowed).toBe(true);
    }

    const blocked = await checkOrganizerVerificationSubmitRateLimit("u1", "127.0.0.1", store);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
