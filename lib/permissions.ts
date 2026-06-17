import { createClient } from "@/lib/supabase/server";
import type { PermissionSet } from "@/lib/types";

export async function getDocumentPermissions(documentId: string): Promise<PermissionSet> {
  const supabase = createClient();
  const [view, download, print, edit, del, share] = await Promise.all([
    supabase.rpc("can_view_document", { p_document_id: documentId }),
    supabase.rpc("can_download_document", { p_document_id: documentId }),
    supabase.rpc("can_print_document", { p_document_id: documentId }),
    supabase.rpc("can_edit_document", { p_document_id: documentId }),
    supabase.rpc("can_delete_document", { p_document_id: documentId }),
    supabase.rpc("can_share_document", { p_document_id: documentId })
  ]);
  return {
    canView: Boolean(view.data),
    canDownload: Boolean(download.data),
    canPrint: Boolean(print.data),
    canEdit: Boolean(edit.data),
    canDelete: Boolean(del.data),
    canShare: Boolean(share.data)
  };
}
