import { AdminRequestForm } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminRequestPage() {
  const profile = await requireProfile();
  const supabase = createClient();
  const { data } = await supabase.from("admin_requests").select("*").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(5);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Request Admin Access">
        {profile.role === "user" ? <AdminRequestForm /> : <p className="text-sm text-slate-500">You already have elevated access.</p>}
      </Card>
      <Card title="My Requests">
        {!data?.length ? <EmptyState title="No admin request submitted yet." /> : data.map((r: any) => <div className="mb-3 rounded-md border p-3" key={r.id}><div className="font-semibold capitalize">{r.status}</div><p className="text-sm text-slate-500">{r.reason}</p></div>)}
      </Card>
    </div>
  );
}
