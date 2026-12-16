import "server-only";
import {
  AuditActorType,
  OrganizerMemberRole,
  ProgramStatus,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { hasOrganizerPermission } from "@/features/organizers/services/organizer-members";
import { isVerifiedOrganizerUser } from "@/features/organizers/services/organizer-profile";
import {
  deleteCloudinaryAsset,
  type CloudinaryUploadResult,
} from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import { parseJakartaDateBoundary } from "@/lib/utils/format";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { generateUniqueSlug } from "@/lib/utils/slug";
import { saveProgramSchema } from "@/lib/validations/program";
import {
  parsePackagesJson,
  type ProgramPackageInput,
} from "@/lib/validations/program-package";
import { syncProgramPackagesInTx } from "./program-packages";
import {
  extractZodFieldErrors,
  findVerifiedOrganizerByUserId,
  isPrismaUniqueViolation,
  uploadProgramCover,
  type CoverUploadInput,
} from "./program-helpers";

export type { CoverUploadInput };

export interface CreateProgramRepository {
  findVerifiedOrganizerByUserId(userId: string): Promise<{
    id: string;
    userRole: Role;
    verificationStatus: VerificationStatus;
    memberRole?: OrganizerMemberRole;
  } | null>;
  categoryExists(categoryId: string): Promise<boolean>;
  slugExists(slug: string): Promise<boolean>;
  createDraftProgram(input: {
    organizerId: string;
    userId: string;
    slug: string;
    title: string;
    categoryId: string;
    summary: string;
    description: string;
    coverImageUrl: string;
    coverImagePublicId: string | null;
    targetAmount: number;
    startDate: Date;
    endDate: Date | null;
    supportingDocUrl: string | null;
    packages?: ProgramPackageInput[];
    ip?: string | null;
  }): Promise<{ id: string; slug: string }>;
}

const prismaRepo: CreateProgramRepository = {
  findVerifiedOrganizerByUserId,
  categoryExists: async (categoryId) => {
    const found = await prisma.programCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    return Boolean(found);
  },
  slugExists: async (slug) => {
    const found = await prisma.program.findUnique({
      where: { slug },
      select: { id: true },
    });
    return Boolean(found);
  },
  createDraftProgram: (input) =>
    prisma.$transaction(async (tx) => {
      const program = await tx.program.create({
        data: {
          organizerId: input.organizerId,
          slug: input.slug,
          title: input.title,
          categoryId: input.categoryId,
          summary: input.summary,
          description: input.description,
          coverImageUrl: input.coverImageUrl,
          coverImagePublicId: input.coverImagePublicId,
          targetAmount: input.targetAmount,
          startDate: input.startDate,
          endDate: input.endDate,
          supportingDocUrl: input.supportingDocUrl,
          status: ProgramStatus.DRAFT,
        },
        select: { id: true, slug: true },
      });

      if (input.packages && input.packages.length > 0) {
        await syncProgramPackagesInTx(tx, program.id, input.packages);
      }

      await writeAuditLog(tx, {
        actorId: input.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.PROGRAM_DRAFT_CREATED,
        entityType: "Program",
        entityId: program.id,
        after: {
          organizerId: input.organizerId,
          slug: program.slug,
          status: ProgramStatus.DRAFT,
          targetAmount: input.targetAmount,
        },
        ip: input.ip ?? null,
      });

      return program;
    }),
};

export type CreateProgramResult =
  | { ok: true; programId: string; slug: string }
  | {
      ok: false;
      statusCode: 400 | 403 | 503;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function createOrganizerProgram(
  userId: string,
  rawInput: unknown,
  coverFile: CoverUploadInput | null,
  context: { ip?: string | null; packagesJson?: unknown } = {},
  deps: {
    repo?: CreateProgramRepository;
    isStorageConfigured?: () => boolean;
    uploadCover?: (input: {
      bytes: Uint8Array;
      mimeType: string;
      folder: string;
    }) => Promise<CloudinaryUploadResult>;
    deleteCover?: (publicId: string) => Promise<void>;
  } = {},
): Promise<CreateProgramResult> {
  const repo = deps.repo ?? prismaRepo;
  const organizer = await repo.findVerifiedOrganizerByUserId(userId);
  if (
    !organizer ||
    !isVerifiedOrganizerUser(organizer.userRole, organizer.verificationStatus) ||
    !hasOrganizerPermission(
      organizer.memberRole ?? OrganizerMemberRole.OWNER,
      "MANAGE_PROGRAMS",
    )
  ) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya organizer atau editor program terverifikasi yang dapat membuat program.",
    };
  }

  const parsed = saveProgramSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: "Data program belum lengkap atau tidak valid.",
      fieldErrors: extractZodFieldErrors(parsed.error),
    };
  }

  const parsedPackages = parsePackagesJson(context.packagesJson);
  if (!parsedPackages.ok) {
    return {
      ok: false,
      statusCode: 400,
      message: parsedPackages.message,
      fieldErrors: { packages: parsedPackages.message },
    };
  }

  const hasCategory = await repo.categoryExists(parsed.data.categoryId);
  if (!hasCategory) {
    return {
      ok: false,
      statusCode: 400,
      message: "Kategori program tidak ditemukan.",
      fieldErrors: { categoryId: "Kategori program tidak ditemukan." },
    };
  }

  let coverImageUrl = "";
  let coverImagePublicId: string | null = null;
  if (coverFile) {
    const uploaded = await uploadProgramCover(coverFile, organizer.id, deps);
    if (!uploaded.ok) {
      return uploaded;
    }
    coverImageUrl = uploaded.secureUrl;
    coverImagePublicId = uploaded.publicId;
  }

  const sanitizedDescription = sanitizeHtml(parsed.data.description);
  const startDate = parseJakartaDateBoundary(parsed.data.startDate, "start");
  const endDate = parsed.data.endDate
    ? parseJakartaDateBoundary(parsed.data.endDate, "end")
    : null;

  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const slug = await generateUniqueSlug(parsed.data.title, (candidate) =>
        repo.slugExists(candidate),
      );
      try {
        const created = await repo.createDraftProgram({
          organizerId: organizer.id,
          userId,
          slug,
          title: parsed.data.title,
          categoryId: parsed.data.categoryId,
          summary: parsed.data.summary,
          description: sanitizedDescription,
          coverImageUrl,
          coverImagePublicId,
          targetAmount: parsed.data.targetAmount,
          startDate,
          endDate,
          supportingDocUrl: parsed.data.supportingDocUrl ?? null,
          packages: parsedPackages.packages,
          ip: context.ip,
        });
        return { ok: true, programId: created.id, slug: created.slug };
      } catch (error) {
        if (isPrismaUniqueViolation(error, "slug") && attempt < 2) {
          continue;
        }
        throw error;
      }
    }
  } catch (error) {
    if (coverImagePublicId) {
      try {
        await (deps.deleteCover ?? ((id) => deleteCloudinaryAsset(id)))(
          coverImagePublicId,
        );
      } catch {
        // Abaikan kegagalan cleanup gambar yatim di Cloudinary.
      }
    }
    throw error;
  }

  throw new Error("Gagal membuat slug program yang unik.");
}
