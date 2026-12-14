"use client";

import { useState } from "react";
import { HeartHandshake, Sparkles } from "lucide-react";
import {
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  Pagination,
  ProgressBar,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";
import { MobileShell } from "@/components/shared/mobile-shell";
import { MobileHeader } from "@/components/shared/mobile-header";
import { formatDate, formatRelativeTime, formatRupiah } from "@/lib/utils/format";

export function UiPreviewClient() {
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(1);
  const { showToast } = useToast();

  return (
    <MobileShell
      hasBottomNav={false}
      header={<MobileHeader title="Design System Preview" />}
    >
      <div className="space-y-5 p-4">
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-900">Tombol & Badge</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button loading>Loading</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="primary">Terverifikasi</Badge>
            <Badge variant="success">Lunas</Badge>
            <Badge variant="warning">Menunggu</Badge>
            <Badge variant="danger">Ditolak</Badge>
            <Badge variant="neutral">Draf</Badge>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-900">Form Controls</h2>
          <Input label="Nama Donatur" placeholder="Masukkan nama" required />
          <Input
            label="Email"
            type="email"
            error="Format email tidak valid"
            defaultValue="salah"
          />
          <Select
            label="Kategori Program"
            placeholder="Pilih kategori"
            defaultValue=""
            options={[
              { label: "Pendidikan", value: "pendidikan" },
              { label: "Kesehatan", value: "kesehatan" },
              { label: "Zakat", value: "zakat" },
            ]}
          />
          <Textarea label="Doa & Dukungan" placeholder="Tulis doa terbaik..." />
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-900">
            Progres, Avatar, Formatter
          </h2>
          <div className="flex items-center gap-3">
            <Avatar name="Ahmad Fauzi" size="lg" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-ink-900">
                {formatRupiah(1250000)}
              </p>
              <ProgressBar value={65} />
              <p className="text-xs text-ink-500">
                {formatDate(new Date())} • {formatRelativeTime(new Date())}
              </p>
            </div>
          </div>
          <Skeleton className="h-10 w-full" />
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-900">
            Overlay & Toast
          </h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalOpen(true)}>
              Modal
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDrawerOpen(true)}>
              Drawer Kanan
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSheetOpen(true)}>
              Bottom Sheet
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                showToast({ message: "Donasi berhasil disimpan", variant: "success" })
              }
            >
              Toast
            </Button>
          </div>
        </Card>

        <Tabs
          items={[
            {
              id: "kabar",
              label: "Kabar",
              content: (
                <EmptyState
                  icon={<HeartHandshake className="h-6 w-6" />}
                  title="Belum ada kabar terbaru"
                  description="Pembaruan penyaluran program akan tampil di sini."
                />
              ),
            },
            {
              id: "status",
              label: "Status",
              content: (
                <div className="space-y-3">
                  <LoadingState />
                  <ErrorState onRetry={() => {}} />
                </div>
              ),
            },
          ]}
        />

        <Pagination page={page} totalPages={5} onPageChange={setPage} />
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Konfirmasi">
        <p className="text-sm text-ink-700">
          Contoh modal yang dibatasi lebar container 480px.
        </p>
      </Modal>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        side="right"
        title="Menu"
      >
        <p className="flex items-center gap-2 text-sm text-ink-700">
          <Sparkles className="h-4 w-4 text-primary" />
          Drawer muncul dari sisi kanan container.
        </p>
      </Drawer>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Pilih Nominal"
      >
        <p className="text-sm text-ink-700">
          Bottom sheet responsif di dalam container mobile.
        </p>
      </BottomSheet>
    </MobileShell>
  );
}
