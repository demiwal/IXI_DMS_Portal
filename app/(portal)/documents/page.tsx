import Link from "next/link";
import { Badge, Card, EmptyState, SecondaryLink } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DocumentsPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const profile = await requireProfile();
  const supabase = createClient();
  let query = supabase
    .from("documents")
    .select("*, document_nodes(name), document_types(name), document_statuses(name)")
    .eq("is_deleted", false)
    .eq("is_upload_complete", true)
    .order("created_at", { ascending: false });
  if (searchParams.q) query = query.textSearch("search_vector", searchParams.q, { type: "websearch" });
  if (searchParams.visibility) query = query.eq("visibility", searchParams.visibility);
  const { data: docs } = await query.limit(100);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Documents</h1><p className="text-sm text-slate-500">Search and browse allowed completed documents.</p></div>
        {profile.role !== "user" && <SecondaryLink href="/documents/upload">Upload Document</SecondaryLink>}
      </div>
      <Card>
        <form className="grid gap-3 sm:grid-cols-3">
          <input name="q" defaultValue={searchParams.q || ""} placeholder="Search title, tags, location..." className="rounded-md border px-3 py-2" />
          <select name="visibility" defaultValue={searchParams.visibility || ""} className="rounded-md border px-3 py-2"><option value="">All visibility</option><option>private</option><option>unlisted</option><option>public</option></select>
          <button className="rounded-md bg-ixi-blue px-4 py-2 font-semibold text-white">Search</button>
        </form>
      </Card>
      <Card title="Document List">
        {!docs?.length ? <EmptyState title="No documents found." body="Try another search or folder." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left"><th className="py-2">Title</th><th>Folder</th><th>Type</th><th>Status</th><th>Visibility</th><th>Date</th><th>Actions</th></tr></thead>
              <tbody>{docs.map((doc: any) => (
                <tr key={doc.id} className="border-b">
                  <td className="py-3 font-semibold">{doc.title}</td><td>{doc.document_nodes?.name}</td><td>{doc.document_types?.name}</td><td>{doc.document_statuses?.name}</td>
                  <td><Badge tone={doc.visibility === "public" ? "green" : doc.visibility === "unlisted" ? "saffron" : "slate"}>{doc.visibility}</Badge></td>
                  <td>{doc.document_date}</td><td><Link className="font-semibold text-ixi-blue" href={`/documents/${doc.id}`}>Open</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
