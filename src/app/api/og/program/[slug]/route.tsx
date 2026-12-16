import { renderProgramOgCardResponse } from "@/features/fundraisers/services/og-program-card-renderer";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  return renderProgramOgCardResponse(request.url, slug);
}
