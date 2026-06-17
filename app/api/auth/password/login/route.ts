import { createAuditLog } from "@/lib/audit";
import { verifyPasswordLogin } from "@/lib/hostinger/auth";
import { fail, getIp, ok } from "@/lib/http";

export async function POST(request: Request) {
  const { email, password } = await request.json();
  if (!email || !password) return fail("VALIDATION_ERROR", "Email and password are required");
  try {
    const profile = await verifyPasswordLogin(email, password, getIp(request), request.headers.get("user-agent"));
    await createAuditLog({
      actor_user_id: profile.id,
      actor_role: profile.role,
      action: "password_login",
      ip_address: getIp(request),
      user_agent: request.headers.get("user-agent")
    });
    return ok({ redirectTo: profile.profile_completed ? "/dashboard" : "/profile-setup" });
  } catch (error) {
    await createAuditLog({
      action: "failed_login",
      ip_address: getIp(request),
      user_agent: request.headers.get("user-agent"),
      metadata: { email, method: "password", reason: error instanceof Error ? error.message : "Unknown error" }
    });
    return fail("INVALID_PASSWORD_LOGIN", error instanceof Error ? error.message : "Invalid login", 401);
  }
}
