import { createClient } from "@/lib/supabase/server";
import { createAuditLog } from "@/lib/audit";
import { fail, getIp, ok } from "@/lib/http";

export async function POST(request: Request) {
  try {
    const { email, token } = await request.json();

    if (!email || !token) {
      return fail("VALIDATION_ERROR", "Email and OTP are required");
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.verifyOtp({ email, token });

    if (error || !data.user) {
      await createAuditLog({
        action: "failed_login",
        ip_address: getIp(request),
        user_agent: request.headers.get("user-agent"),
        metadata: { email }
      }).catch(() => null);

      return fail("INVALID_OTP", error?.message || "Invalid OTP", 401);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role,profile_completed")
      .eq("id", data.user.id)
      .maybeSingle();

    await createAuditLog({
      actor_user_id: data.user.id,
      actor_role: (profile as any)?.role ?? null,
      action: "otp_login",
      ip_address: getIp(request),
      user_agent: request.headers.get("user-agent")
    }).catch(() => null);

    return ok({
      redirectTo: (profile as any)?.profile_completed ? "/dashboard" : "/profile-setup"
    });
  } catch (error) {
    return fail(
      "OTP_VERIFY_FAILED",
      error instanceof Error ? error.message : "Unable to verify OTP",
      500
    );
  }
}
