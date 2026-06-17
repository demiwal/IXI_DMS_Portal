import { getDocumentPermissions } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit";
import { fail, getIp, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canView) return fail("PERMISSION_DENIED", "View not allowed", 403);
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "document_viewed", document_id: params.id, ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  return ok({});
}
