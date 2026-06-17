import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAuditLog } from "@/lib/audit";
import { queueEmailNotification } from "@/lib/email";
import { requireRole } from "@/lib/auth";
import { fail } from "@/lib/http";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireRole(["superadmin"]);
  const form = await request.formData();
  const role = String(form.get("role") || "user");
  if (!["superadmin", "admin", "user"].includes(role)) return fail("VALIDATION_ERROR", "Invalid role", 400);
  const supabase = createClient();
  const { data: target, error } = await supabase.from("profiles").select("email").eq("id", params.id).single();
  if (error || !target) return fail("NOT_FOUND", error?.message || "User not found", 404);
  const { error: updateError } = await supabase.from("profiles").update({ role }).eq("id", params.id);
  if (updateError) return fail("ROLE_UPDATE_FAILED", updateError.message, 400);
  const audit = await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "role_changed", metadata: { user_id: params.id, role } });
  if (target?.email) await queueEmailNotification({ notification_type: "role_change", recipient_email: target.email, recipient_user_id: params.id, audit_log_id: (audit as any)?.id, subject: "Your portal role was updated" });
  redirect("/superadmin/users");
}
