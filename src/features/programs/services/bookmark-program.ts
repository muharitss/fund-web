import "server-only";
import { prisma } from "@/lib/db/prisma";
import {
  mapProgramCard,
  PUBLIC_PROGRAM_CARD_SELECT,
  PUBLIC_PROGRAM_STATUSES,
  type ProgramRecordLike,
  type PublicProgramCardItem,
} from "./types";

export interface BookmarkRepository {
  findPublicProgram(programId: string): Promise<{ id: string } | null>;
  findBookmark(userId: string, programId: string): Promise<{ id: string } | null>;
  createBookmark(userId: string, programId: string): Promise<void>;
  deleteBookmark(id: string): Promise<void>;
  listBookmarkedPrograms(userId: string): Promise<
    Array<{
      program: ProgramRecordLike;
    }>
  >;
}

const prismaRepo: BookmarkRepository = {
  findPublicProgram: (programId) =>
    prisma.program.findFirst({
      where: {
        id: programId,
        status: { in: PUBLIC_PROGRAM_STATUSES },
      },
      select: { id: true },
    }),
  findBookmark: (userId, programId) =>
    prisma.programBookmark.findUnique({
      where: { userId_programId: { userId, programId } },
      select: { id: true },
    }),
  async createBookmark(userId, programId) {
    await prisma.programBookmark.create({
      data: { userId, programId },
    });
  },
  async deleteBookmark(id) {
    await prisma.programBookmark.delete({ where: { id } });
  },
  listBookmarkedPrograms: (userId) =>
    prisma.programBookmark.findMany({
      where: {
        userId,
        program: { status: { in: PUBLIC_PROGRAM_STATUSES } },
      },
      orderBy: { createdAt: "desc" },
      select: {
        program: {
          select: PUBLIC_PROGRAM_CARD_SELECT,
        },
      },
    }),
};

export type ToggleBookmarkResult =
  | { ok: true; bookmarked: boolean }
  | { ok: false; statusCode: number; message: string };

export async function toggleProgramBookmark(
  userId: string,
  programId: string,
  repo: BookmarkRepository = prismaRepo,
): Promise<ToggleBookmarkResult> {
  const cleanProgramId = programId.trim();
  if (!userId.trim() || !cleanProgramId) {
    return { ok: false, statusCode: 400, message: "Program tidak valid." };
  }

  const program = await repo.findPublicProgram(cleanProgramId);
  if (!program) {
    return {
      ok: false,
      statusCode: 404,
      message: "Program tidak ditemukan atau tidak aktif.",
    };
  }

  const existing = await repo.findBookmark(userId, cleanProgramId);
  if (existing) {
    await repo.deleteBookmark(existing.id);
    return { ok: true, bookmarked: false };
  }

  await repo.createBookmark(userId, cleanProgramId);
  return { ok: true, bookmarked: true };
}

export async function isProgramBookmarked(
  userId: string,
  programId: string,
  repo: BookmarkRepository = prismaRepo,
): Promise<boolean> {
  if (!userId.trim() || !programId.trim()) return false;
  const existing = await repo.findBookmark(userId, programId);
  return Boolean(existing);
}

export async function listUserBookmarkedPrograms(
  userId: string,
  repo: BookmarkRepository = prismaRepo,
): Promise<PublicProgramCardItem[]> {
  const rows = await repo.listBookmarkedPrograms(userId);
  return rows.map(({ program }) => mapProgramCard(program));
}
