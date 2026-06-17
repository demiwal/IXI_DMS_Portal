import { Card, EmptyState } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AuditLogsPage() {
  await requireRole(["admin", "superadmin"]);
  const supabase = createClient();
  const { data } = await supabase.from("audit_logs_display").select("*").order("created_at", { ascending: false }).limit(100);
  return <Card title="Audit Logs">{!data?.length ? <EmptyState title="No activity logs found." /> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Time IST</th><th>Action</th><th>Actor</th><th>Document</th><th>IP</th></tr></thead><tbody>{data.map((l: any) => <tr key={l.id} className="border-b"><td className="py-2">{new Date(l.timestamp_ist).toLocaleString()}</td><td>{l.action}</td><td>{l.actor_user_id}</td><td>{l.document_id}</td><td>{l.ip_address}</td></tr>)}</tbody></table></div>}</Card>;
}
