import Link from "next/link";
import { Card, EmptyState } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function SharedWithMePage() {
  const profile = await requireProfile();
  const supabase = createClient();
  const { data } = await supabase
    .from("document_shares")
    .select("*, documents(id,title,visibility,document_date)")
    .eq("shared_with_user_id", profile.id)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  return (
    <Card title="Shared With Me">
      {!data?.length ? <EmptyState title="No documents have been shared with you." /> : (
        <div className="grid gap-3">
          {data.map((share: any) => <div key={share.id} className="rounded-md border p-3">
            <div className="font-semibold">{share.documents?.title}</div>
            <div className="text-sm text-slate-500">View: yes / Download: {share.can_download ? "yes" : "no"} / Print: {share.can_print ? "yes" : "no"}</div>
            <Link className="text-sm font-semibold text-ixi-blue" href={`/documents/${share.document_id}`}>Open document</Link>
          </div>)}
        </div>
      )}
    </Card>
  );
}
