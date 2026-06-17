import { notFound } from "next/navigation";
import { ShareForm } from "@/components/forms";
import { Badge, Card, SecondaryLink } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { getDocumentPermissions } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

export default async function DocumentDetailPage({ params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const supabase = createClient();
  const [{ data: doc }, { data: file }, perms] = await Promise.all([
    supabase.from("documents").select("*, document_nodes(name), document_types(name), document_statuses(name)").eq("id", params.id).maybeSingle(),
    supabase.from("document_files").select("*").eq("document_id", params.id).eq("is_current", true).eq("is_deleted", false).maybeSingle(),
    getDocumentPermissions(params.id)
  ]);
  if (!doc || !perms.canView) notFound();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{doc.title}</h1><p className="text-sm text-slate-500">{doc.document_nodes?.name} / {doc.document_types?.name}</p></div>
        <div className="flex gap-2"><Badge>{doc.visibility}</Badge>{doc.is_sensitive && <Badge tone="red">Sensitive</Badge>}</div>
      </div>
      <Card title="Actions">
        <div className="flex flex-wrap gap-3">
          <button data-purpose="view" data-id={doc.id} className="signed-url rounded-md bg-ixi-blue px-3 py-2 text-sm font-semibold text-white">View File</button>
          {perms.canDownload && <button data-purpose="download" data-id={doc.id} className="signed-url rounded-md border px-3 py-2 text-sm font-semibold">Download</button>}
          {perms.canPrint && <button data-purpose="print" data-id={doc.id} className="signed-url rounded-md border px-3 py-2 text-sm font-semibold">Print</button>}
          {perms.canEdit && <SecondaryLink href={`/documents/${doc.id}/edit`}>Edit</SecondaryLink>}
          {perms.canShare && <SecondaryLink href={`/documents/${doc.id}/share`}>Share</SecondaryLink>}
        </div>
        <script dangerouslySetInnerHTML={{ __html: `document.querySelectorAll('.signed-url').forEach((b)=>b.addEventListener('click',async()=>{const r=await fetch('/api/documents/'+b.dataset.id+'/file-url',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({purpose:b.dataset.purpose})});const d=await r.json();if(d.signedUrl){window.open(d.signedUrl,'_blank')}else{alert(d.message||'Not allowed')}}));` }} />
      </Card>
      <Card title="Metadata">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {Object.entries({Status: doc.document_statuses?.name, Date: doc.document_date, Related: doc.related_person_company, ValidFrom: doc.valid_from, ValidUpto: doc.valid_upto || "-", File: file?.original_file_name || "No file"}).map(([k,v]) => <div key={k}><dt className="font-semibold text-slate-500">{k}</dt><dd>{String(v)}</dd></div>)}
        </dl>
        <p className="mt-4 text-sm text-slate-700">{doc.description}</p>
      </Card>
      {(profile.role !== "user" && perms.canShare) && <Card title="Quick Share"><ShareForm documentId={doc.id} /></Card>}
    </div>
  );
}
