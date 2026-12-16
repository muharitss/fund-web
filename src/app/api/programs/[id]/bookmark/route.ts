import { NextResponse, type NextRequest } from "next/server";
import { toggleProgramBookmark } from "@/features/programs/services/bookmark-program";
import { getCurrentUser } from "@/lib/auth/guards";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk untuk menyimpan program." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const result = await toggleProgramBookmark(user.id, id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.statusCode },
    );
  }

  return NextResponse.json({ bookmarked: result.bookmarked });
}
