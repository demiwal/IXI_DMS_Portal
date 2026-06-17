import { Card } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminRequestsPage() {
  await requireRole(["superadmin"]);
  const supabase = createClient();
  const { data } = await supabase.from("admin_requests").select("*, profiles(full_name,email,mobile,role)").order("created_at", { ascending: false });
  return <Card title="Admin Access Requests"><div className="grid gap-3">{data?.map((r: any) => <div key={r.id} className="rounded-md border p-4"><div className="font-semibold">{r.profiles?.full_name || r.profiles?.email}</div><p className="text-sm text-slate-500">{r.reason}</p><div className="mt-2 text-sm">Status: {r.status}</div>{r.status === "pending" && <div className="mt-3 flex gap-2"><form action={`/api/admin-requests/${r.id}/approve`} method="post"><button className="rounded-md bg-ixi-green px-3 py-2 text-sm font-semibold text-white">Approve</button></form><form action={`/api/admin-requests/${r.id}/reject`} method="post"><button className="rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white">Reject</button></form></div>}</div>)}</div></Card>;
}
