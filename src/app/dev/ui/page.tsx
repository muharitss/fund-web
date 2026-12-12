import { notFound } from "next/navigation";
import { UiPreviewClient } from "./ui-preview-client";

export const dynamic = "force-dynamic";

export default function DevUiPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <UiPreviewClient />;
}
