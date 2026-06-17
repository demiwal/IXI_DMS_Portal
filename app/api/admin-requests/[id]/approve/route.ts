import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAuditLog } from "@/lib/audit";
import { queueEmailNotification } from "@/lib/email";
import { requireRole } from "@/lib/auth";
import { fail } from "@/lib/http";

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const profile = await requireRole(["superadmin"]);
  const supabase = createClient();
  const { data: req, error } = await supabase.from("admin_requests").select("*, profiles(email)").eq("id", params.id).single();
  if (error || !req) return fail("NOT_FOUND", error?.message || "Admin request not found", 404);
  const { error: updateError } = await supabase.from("admin_requests").update({ status: "approved", reviewed_by: profile.id, reviewed_at: new Date().toISOString() }).eq("id", params.id);
  if (updateError) return fail("REQUEST_UPDATE_FAILED", updateError.message, 400);
  await supabase.from("profiles").update({ role: "admin" }).eq("id", req.user_id);
  const audit = await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "admin_request_approved", metadata: { request_id: params.id, user_id: req.user_id } });
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "role_changed", metadata: { user_id: req.user_id, role: "admin" } });
  if (req.profiles?.email) await queueEmailNotification({ notification_type: "admin_request", recipient_email: req.profiles.email, recipient_user_id: req.user_id, audit_log_id: (audit as any)?.id, subject: "Admin access approved" });
  redirect("/superadmin/admin-requests");
}
