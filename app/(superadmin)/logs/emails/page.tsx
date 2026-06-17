import { Card, EmptyState } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function EmailLogsPage() {
  await requireRole(["admin", "superadmin"]);
  const supabase = createClient();
  const { data } = await supabase.from("email_notifications").select("*").order("created_at", { ascending: false }).limit(100);
  return <Card title="Email Notifications Log">{!data?.length ? <EmptyState title="No email notifications found." /> : <div className="grid gap-3">{data.map((e: any) => <div key={e.id} className="rounded-md border p-3"><div className="font-semibold">{e.subject}</div><div className="text-sm text-slate-500">{e.notification_type} / {e.delivery_status} / {e.recipient_email}</div></div>)}</div>}</Card>;
}
