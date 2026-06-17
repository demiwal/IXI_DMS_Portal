import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { setUserPassword } from "@/lib/hostinger/auth";
import { queueEmailNotification } from "@/lib/email";
import { fail } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireRole(["superadmin"]);
  const form = await request.formData();
  const password = String(form.get("password") || "");
  const mustChange = form.get("must_change_password") === "on";
  if (!password) return fail("VALIDATION_ERROR", "Password is required", 400);
  try {
    await setUserPassword(params.id, password, profile.id, mustChange);
  } catch (error) {
    return fail("PASSWORD_SET_FAILED", error instanceof Error ? error.message : "Unable to set password", 400);
  }
  const supabase = createClient();
  const { data: target } = await supabase.from("profiles").select("email").eq("id", params.id).maybeSingle();
  const audit = await createAuditLog({
    actor_user_id: profile.id,
    actor_role: profile.role,
    action: "password_set",
    metadata: { user_id: params.id, must_change_password: mustChange }
  });
  if (target?.email) {
    await queueEmailNotification({
      notification_type: "password_changed",
      recipient_email: target.email,
      recipient_user_id: params.id,
      audit_log_id: (audit as any)?.id,
      subject: "Your IXI portal password was set"
    });
  }
  redirect("/superadmin/users");
}
