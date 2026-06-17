import { ShareDocumentActions } from "@/components/forms";
import { Card } from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashShareToken } from "@/lib/share-token";

export const dynamic = "force-dynamic";

export default async function ShareDocumentPage({ params }: { params: { token: string } }) {
  const admin = createAdminClient();
  const { data } = await admin.from("document_shares").select("*, documents(id,title,description)").eq("share_token_hash", hashShareToken(params.token)).maybeSingle();
  if (!data || data.revoked_at) return <main className="p-6"><Card title="Access denied">This link is not active.</Card></main>;
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Card title={data.documents?.title || "Shared Document"}>
        <p className="text-sm text-slate-600">{data.documents?.description}</p>
        <ShareDocumentActions token={params.token} canDownload={data.can_download} canPrint={data.can_print} />
      </Card>
    </main>
  );
}
