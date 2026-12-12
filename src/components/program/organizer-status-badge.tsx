import type { ProgramStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { PROGRAM_STATUS_META } from "@/config/program";

export function OrganizerStatusBadge({ status }: { status: ProgramStatus }) {
  const meta = PROGRAM_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
