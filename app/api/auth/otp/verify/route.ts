import { createClient } from "@/lib/supabase/server";
import { createAuditLog } from "@/lib/audit";
import { fail, getIp, ok } from "@/lib/http";

export async function POST(request: Request) {
  const { email, token } = await request.json();
  if (!email || !token) return fail("VALIDATION_ERROR", "Email and OTP are required");
  const supabase = createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) {
    await createAuditLog({ action: "failed_login", ip_address: getIp(request), user_agent: request.headers.get("user-agent"), metadata: { email } });
    return fail("INVALID_OTP", error?.message || "Invalid OTP", 401);
  }
  const { data: profile } = await supabase.from("profiles").select("role,profile_completed").eq("id", data.user.id).maybeSingle();
  await createAuditLog({ actor_user_id: data.user.id, actor_role: (profile as any)?.role, action: "otp_login", ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  return ok({ redirectTo: (profile as any)?.profile_completed ? "/dashboard" : "/profile-setup" });
}
