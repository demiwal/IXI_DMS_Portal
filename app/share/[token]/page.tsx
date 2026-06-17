import Link from "next/link";
import { Card } from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashShareToken } from "@/lib/share-token";

export const dynamic = "force-dynamic";

export default async function ShareLandingPage({ params }: { params: { token: string } }) {
  const admin = createAdminClient();
  const { data } = await admin.from("document_shares").select("*, documents(title)").eq("share_token_hash", hashShareToken(params.token)).maybeSingle();
  if (!data || data.revoked_at) return <main className="p-6"><Card title="Link unavailable">This shared link has expired or has been revoked.</Card></main>;
  return <main className="mx-auto max-w-xl p-6"><Card title="Secure Shared Document"><p className="text-sm text-slate-600">{data.documents?.title}</p><Link className="mt-4 inline-block rounded-md bg-ixi-blue px-4 py-2 text-sm font-semibold text-white" href={`/share/${params.token}/document`}>Open Document</Link></Card></main>;
}
