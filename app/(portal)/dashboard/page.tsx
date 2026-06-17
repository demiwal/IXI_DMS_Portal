import { Card, SecondaryLink } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const profile = await requireProfile();
  const supabase = createClient();
  const [{ count: docs }, { count: shared }, { count: exports }] = await Promise.all([
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("is_upload_complete", true).eq("is_deleted", false),
    supabase.from("document_shares").select("id", { count: "exact", head: true }),
    supabase.from("export_jobs").select("id", { count: "exact", head: true })
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ixi-ink">Dashboard</h1>
        <p className="text-sm text-slate-500">Welcome, {profile.full_name || profile.email}. You are signed in as {profile.role}.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card title="Documents"><div className="text-3xl font-bold text-ixi-blue">{docs || 0}</div><p className="text-sm text-slate-500">Allowed completed records</p></Card>
        <Card title="Shares"><div className="text-3xl font-bold text-ixi-saffron">{shared || 0}</div><p className="text-sm text-slate-500">Share records visible to you</p></Card>
        <Card title="Exports"><div className="text-3xl font-bold text-ixi-green">{exports || 0}</div><p className="text-sm text-slate-500">Export jobs</p></Card>
      </div>
      <Card title="Quick Actions">
        <div className="flex flex-wrap gap-3">
          <SecondaryLink href="/documents">Browse Documents</SecondaryLink>
          {profile.role !== "user" && <SecondaryLink href="/documents/upload">Upload Document</SecondaryLink>}
          <SecondaryLink href="/shared-with-me">Shared With Me</SecondaryLink>
          {profile.role === "superadmin" && <SecondaryLink href="/superadmin/admin-requests">Review Admin Requests</SecondaryLink>}
        </div>
      </Card>
    </div>
  );
}
