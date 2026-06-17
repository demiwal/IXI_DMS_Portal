import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { fail } from "@/lib/http";
import { createAuditLog } from "@/lib/audit";

export async function POST(request: Request, { params }: { params: { key: string } }) {
  const profile = await requireRole(["superadmin"]);
  const form = await request.formData();
  const raw = String(form.get("value") || "{}");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return fail("VALIDATION_ERROR", "Setting value must be valid JSON", 400);
  }
  const supabase = createClient();
  const { error } = await supabase.from("portal_settings").update({ value, updated_by: profile.id }).eq("key", params.key);
  if (error) return fail("SETTING_UPDATE_FAILED", error.message, 400);
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "settings_updated", metadata: { key: params.key } });
  redirect("/settings");
}
