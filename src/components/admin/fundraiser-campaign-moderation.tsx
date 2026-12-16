"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  moderatePersonalCampaignAction,
  type FundraiserActionState,
} from "@/features/fundraisers/actions/fundraiser-actions";
import { formatRupiah } from "@/lib/utils/format";

export interface AdminPersonalCampaignItem {
  id: string;
  code: string;
  customTitle: string | null;
  personalStory: string | null;
  personalTarget: string | null;
  isPublished: boolean;
  moderatedNote: string | null;
  clickCount: number;
  fundraiser: { displayName: string; user: { email: string } };
  program: { title: string; slug: string };
}

const INITIAL_STATE: FundraiserActionState = { status: "idle" };

export function FundraiserCampaignModeration({
  items,
}: {
  items: AdminPersonalCampaignItem[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [state, action, pending] = useActionState(
    moderatePersonalCampaignAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      showToast({ message: state.message, variant: "success" });
      router.refresh();
    } else if (state.status === "error" && state.message) {
      showToast({ message: state.message, variant: "error" });
    }
  }, [state, router, showToast]);

  return (
    <Card className="space-y-3 p-5">
      <div>
        <h3 className="text-base font-bold text-ink-900">
          Moderasi Kampanye Personal Fundraiser ({items.length})
        </h3>
        <p className="text-xs text-ink-500">
          Nonaktifkan kampanye personal jika terdapat narasi ajakan yang tidak sesuai ketentuan.
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-ink-500">Belum ada tautan kampanye personal fundraiser.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="space-y-2 rounded-lg border border-border-subtle p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-ink-900">
                    {item.customTitle ?? item.program.title}
                  </p>
                  <p className="text-ink-500">
                    {item.fundraiser.displayName} ({item.fundraiser.user.email}) ·{" "}
                    <Link
                      href={`/program/${item.program.slug}/f/${item.code}`}
                      className="font-mono text-primary hover:underline"
                    >
                      /program/{item.program.slug}/f/{item.code}
                    </Link>
                  </p>
                  {item.personalTarget && (
                    <p className="text-ink-500">
                      Target pribadi: {formatRupiah(item.personalTarget)}
                    </p>
                  )}
                </div>
                <Badge variant={item.isPublished ? "success" : "danger"}>
                  {item.isPublished ? "Tayang" : "Dinonaktifkan"}
                </Badge>
              </div>

              {item.personalStory && (
                <p className="rounded bg-slate-50 p-2 text-ink-700">{item.personalStory}</p>
              )}

              {item.moderatedNote && (
                <p className="rounded bg-amber-50 p-2 text-amber-900">
                  Catatan moderasi: {item.moderatedNote}
                </p>
              )}

              <form action={action} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="referralId" value={item.id} />
                <input
                  type="hidden"
                  name="isPublished"
                  value={item.isPublished ? "false" : "true"}
                />
                {item.isPublished && (
                  <div className="min-w-[220px] flex-1">
                    <Input
                      label="Catatan Penonaktifan (min. 5 karakter)"
                      name="moderatedNote"
                      required
                      minLength={5}
                      maxLength={300}
                      placeholder="Contoh: Narasi ajakan belum akurat."
                    />
                  </div>
                )}
                <Button
                  type="submit"
                  size="sm"
                  variant={item.isPublished ? "danger" : "outline"}
                  loading={pending}
                >
                  {item.isPublished ? "Nonaktifkan Kampanye" : "Aktifkan Kembali"}
                </Button>
              </form>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
