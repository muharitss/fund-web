import { AuditActorType } from "@prisma/client";
import { NextResponse } from "next/server";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { resolveOrganizerAccessForUser } from "@/features/organizers/services/organizer-members";
import {
  ForbiddenError,
  requireAdminPermission,
  requireUser,
  UnauthorizedError,
} from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import {
  deleteCloudinaryAsset,
  DOCUMENT_MAX_SIZE_BYTES,
  generateSignedPrivateDocumentUrl,
  isCloudinaryConfigured,
  uploadPrivateDocumentToCloudinary,
  validateDocumentFile,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import { extractClientIp } from "@/lib/utils/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const withdrawal = await prisma.withdrawal.findUnique({
      where: { id },
      select: {
        id: true,
        organizerId: true,
        proofStorageKey: true,
        proofResourceType: true,
        organizer: { select: { userId: true } },
      },
    });

    if (!withdrawal) {
      return NextResponse.json(
        { error: "Data pencairan tidak ditemukan." },
        { status: 404 },
      );
    }

    const isOwner = withdrawal.organizer.userId === user.id;
    const isAdmin = hasAdminPermission(user, "FINANCE_VIEW");
    let isFinanceTeam = false;
    if (!isOwner && !isAdmin) {
      const teamAccess = await resolveOrganizerAccessForUser(
        user.id,
        "VIEW_FINANCE",
      );
      isFinanceTeam = teamAccess?.organizerId === withdrawal.organizerId;
    }
    if (!isOwner && !isAdmin && !isFinanceTeam) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    if (!withdrawal.proofStorageKey) {
      return NextResponse.json(
        { error: "Bukti transfer belum diunggah." },
        { status: 404 },
      );
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: "Layanan penyimpanan dokumen privat belum dikonfigurasi." },
        { status: 503 },
      );
    }

    const expiresInSeconds = 120;
    const resourceType: "image" | "raw" =
      withdrawal.proofResourceType === "raw" ? "raw" : "image";
    const url = generateSignedPrivateDocumentUrl({
      publicId: withdrawal.proofStorageKey,
      resourceType,
      expiresInSeconds,
    });

    await writeAuditLog(prisma, {
      actorId: user.id,
      actorType: isAdmin ? AuditActorType.ADMIN : AuditActorType.USER,
      action: AUDIT_ACTIONS.WITHDRAWAL_PROOF_ACCESSED,
      entityType: "Withdrawal",
      entityId: withdrawal.id,
      after: { accessedByRole: user.role },
      ip: extractClientIp(request.headers),
    });

    return NextResponse.json(
      { url, resourceType, expiresInSeconds },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Gagal membuat tautan bukti transfer." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  try {
    const admin = await requireAdminPermission("FINANCE_MANAGE");
    const { id } = await context.params;

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: "Cloudinary belum dikonfigurasi pada environment server." },
        { status: 503 },
      );
    }

    const withdrawal = await prisma.withdrawal.findUnique({
      where: { id },
      select: { id: true, proofStorageKey: true, proofResourceType: true },
    });
    if (!withdrawal) {
      return NextResponse.json(
        { error: "Data pencairan tidak ditemukan." },
        { status: 404 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Berkas bukti transfer wajib diunggah." },
        { status: 400 },
      );
    }
    if (file.size === 0) {
      return NextResponse.json(
        { error: "Berkas bukti transfer tidak boleh kosong." },
        { status: 400 },
      );
    }
    if (file.size > DOCUMENT_MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran dokumen maksimal 5 MB." },
        { status: 400 },
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = validateDocumentFile({
      type: file.type,
      size: file.size,
      bytes,
    });
    if (!validation.ok) {
      return NextResponse.json({ error: validation.message }, { status: 400 });
    }

    const uploaded = await uploadPrivateDocumentToCloudinary({
      bytes,
      mimeType: validation.mimeType,
      folder: CLOUDINARY_FOLDERS.privateWithdrawalProofs,
    });

    const oldProofKey = withdrawal.proofStorageKey;
    const oldProofType =
      withdrawal.proofResourceType === "raw" ? "raw" : "image";

    try {
      await prisma.$transaction(async (tx) => {
        await tx.withdrawal.update({
          where: { id: withdrawal.id },
          data: {
            proofStorageKey: uploaded.publicId,
            proofResourceType: uploaded.resourceType,
          },
        });
        await writeAuditLog(tx, {
          actorId: admin.id,
          actorType: AuditActorType.ADMIN,
          action: AUDIT_ACTIONS.WITHDRAWAL_PROOF_UPLOADED,
          entityType: "Withdrawal",
          entityId: withdrawal.id,
          after: {
            proofStorageKey: uploaded.publicId,
            resourceType: uploaded.resourceType,
          },
          ip: extractClientIp(request.headers),
        });
      });
    } catch (error) {
      await deleteCloudinaryAsset(uploaded.publicId, {
        resourceType: uploaded.resourceType,
        deliveryType: "authenticated",
      }).catch(() => undefined);
      throw error;
    }

    if (oldProofKey && oldProofKey !== uploaded.publicId) {
      await deleteCloudinaryAsset(oldProofKey, {
        resourceType: oldProofType,
        deliveryType: "authenticated",
      }).catch(() => undefined);
    }

    return NextResponse.json({
      uploaded: true,
      resourceType: uploaded.resourceType,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Gagal mengunggah bukti transfer." },
      { status: 500 },
    );
  }
}
