"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SubmitButton } from "@/components/ui";

type Option = { id: string; name: string; full_path?: string };

async function api(path: string, body: unknown, method = "POST") {
  const res = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok || data.ok === false) throw new Error(data.message || "Request failed");
  return data;
}

export function LoginForm() {
  const [mode, setMode] = useState<"otp" | "password">("otp");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 rounded-md border bg-slate-50 p-1 text-sm font-semibold">
        <button type="button" onClick={() => setMode("otp")} className={`rounded px-3 py-2 ${mode === "otp" ? "bg-white text-ixi-blue shadow-sm" : "text-slate-500"}`}>Email OTP</button>
        <button type="button" onClick={() => setMode("password")} className={`rounded px-3 py-2 ${mode === "password" ? "bg-white text-ixi-blue shadow-sm" : "text-slate-500"}`}>Password</button>
      </div>
      <input className="w-full rounded-md border border-slate-300 px-3 py-2" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
      {mode === "otp" && sent && <input className="w-full rounded-md border border-slate-300 px-3 py-2" placeholder="6 digit OTP" value={token} onChange={(e) => setToken(e.target.value)} />}
      {mode === "password" && <input className="w-full rounded-md border border-slate-300 px-3 py-2" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />}
      <button
        className="w-full rounded-md bg-ixi-blue px-4 py-2 font-semibold text-white"
        onClick={async () => {
          try {
            if (mode === "password") {
              const data = await api("/api/auth/password/login", { email, password });
              router.push(data.redirectTo || "/dashboard");
              router.refresh();
            } else if (!sent) {
              await api("/api/auth/otp/send", { email });
              setSent(true);
              setMessage("OTP sent. Please check your email.");
            } else {
              const data = await api("/api/auth/otp/verify", { email, token });
              router.push(data.redirectTo || "/dashboard");
              router.refresh();
            }
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "Something went wrong");
          }
        }}
      >
        {mode === "password" ? "Login with Password" : sent ? "Verify OTP" : "Send OTP"}
      </button>
      {message && <p className="text-sm text-slate-600">{message}</p>}
    </div>
  );
}

export function ProfileForm({ profile }: { profile: any }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        try {
          await api("/api/profile", Object.fromEntries(form), "PATCH");
          router.push("/dashboard");
          router.refresh();
        } catch (error) {
          setMessage(error instanceof Error ? error.message : "Unable to save profile");
        }
      }}
    >
      {["full_name", "mobile", "organization_name", "state", "district", "address"].map((field) => (
        <label key={field} className="grid gap-1 text-sm font-medium text-slate-700">
          {field.replaceAll("_", " ")}
          <input name={field} defaultValue={profile?.[field] || ""} className="rounded-md border border-slate-300 px-3 py-2" />
        </label>
      ))}
      <SubmitButton>Save Profile</SubmitButton>
      {message && <p className="text-sm text-red-600">{message}</p>}
    </form>
  );
}

export function NodeForm({ nodes }: { nodes: Option[] }) {
  const router = useRouter();
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.currentTarget));
      await api("/api/nodes", data);
      router.refresh();
      e.currentTarget.reset();
    }}>
      <input name="name" placeholder="Node name" className="rounded-md border px-3 py-2" required />
      <select name="node_kind" className="rounded-md border px-3 py-2" defaultValue="folder">
        {["folder","branch","department","class","category","project","case","property","location","year","other"].map((x) => <option key={x}>{x}</option>)}
      </select>
      <select name="parent_id" className="rounded-md border px-3 py-2">
        <option value="">Main level</option>
        {nodes.map((node) => <option value={node.id} key={node.id}>{node.full_path || node.name}</option>)}
      </select>
      <input name="description" placeholder="Description" className="rounded-md border px-3 py-2" />
      <div className="sm:col-span-2"><SubmitButton>Create Node</SubmitButton></div>
    </form>
  );
}

export function UploadForm({ nodes, types, statuses }: { nodes: Option[]; types: Option[]; statuses: Option[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <form className="grid gap-4" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fd = new FormData(form);
      const file = fd.get("file") as File;
      if (!file?.size) return setMessage("Please choose a file.");
      const init = await api("/api/documents/upload/init", {
        ...Object.fromEntries(fd),
        tags: String(fd.get("tags") || "").split(",").map((x) => x.trim()).filter(Boolean),
        can_download: fd.get("can_download") === "on",
        can_print: fd.get("can_print") === "on",
        is_sensitive: fd.get("is_sensitive") === "on",
        file_name: file.name,
        file_mime_type: file.type || "application/octet-stream",
        file_size_bytes: file.size
      });
      const uploadForm = new FormData();
      uploadForm.set("file", file);
      uploadForm.set("storagePath", init.storagePath);
      const uploadRes = await fetch("/api/documents/upload/file", { method: "POST", body: uploadForm });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || uploadData.ok === false) throw new Error(uploadData.message || "File upload failed");
      await api("/api/documents/upload/complete", { documentId: init.documentId, fileId: init.fileId, storagePath: init.storagePath });
      router.push(`/documents/${init.documentId}`);
      router.refresh();
    }}>
      <select name="node_id" className="rounded-md border px-3 py-2" required><option value="">Select folder / branch / class</option>{nodes.map((n) => <option key={n.id} value={n.id}>{n.full_path || n.name}</option>)}</select>
      <input name="title" placeholder="Document title" className="rounded-md border px-3 py-2" required />
      <div className="grid gap-3 sm:grid-cols-3">
        <select name="document_type_id" className="rounded-md border px-3 py-2" required>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select name="document_status_id" className="rounded-md border px-3 py-2" required>{statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <input type="date" name="document_date" className="rounded-md border px-3 py-2" required />
      </div>
      <textarea name="description" placeholder="Description" className="rounded-md border px-3 py-2" required />
      <input name="related_person_company" placeholder="Related person/company" className="rounded-md border px-3 py-2" required />
      <div className="grid gap-3 sm:grid-cols-4">{["state","district","tehsil","village"].map((x) => <input key={x} name={x} placeholder={x} className="rounded-md border px-3 py-2" />)}</div>
      <div className="grid gap-3 sm:grid-cols-3">
        <select name="visibility" className="rounded-md border px-3 py-2" defaultValue="private"><option>private</option><option>unlisted</option><option>public</option></select>
        <input type="date" name="valid_from" className="rounded-md border px-3 py-2" required />
        <input type="date" name="valid_upto" className="rounded-md border px-3 py-2" />
      </div>
      <input name="tags" placeholder="tags, comma, separated" className="rounded-md border px-3 py-2" />
      <div className="flex flex-wrap gap-4 text-sm"><label><input name="can_download" type="checkbox" /> Allow download</label><label><input name="can_print" type="checkbox" /> Allow print</label><label><input name="is_sensitive" type="checkbox" /> Sensitive</label></div>
      <input type="file" name="file" className="rounded-md border px-3 py-2" required />
      <SubmitButton>Upload Document</SubmitButton>
      {message && <p className="text-sm text-red-600">{message}</p>}
    </form>
  );
}

export function ShareForm({ documentId }: { documentId: string }) {
  const [link, setLink] = useState("");
  return (
    <form className="grid gap-3" onSubmit={async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.currentTarget));
      const data = await api(`/api/documents/${documentId}/share`, {
        ...fd,
        can_view: true,
        can_download: fd.can_download === "on",
        can_print: fd.can_print === "on"
      });
      setLink(data.shareUrl);
    }}>
      <input name="shared_with_name" placeholder="Recipient name" className="rounded-md border px-3 py-2" />
      <input name="shared_with_email" placeholder="Recipient email" className="rounded-md border px-3 py-2" />
      <input name="shared_with_mobile" placeholder="Recipient mobile" className="rounded-md border px-3 py-2" />
      <select name="share_method" className="rounded-md border px-3 py-2"><option>email</option><option>whatsapp</option><option>facebook</option><option>copy_link</option><option>other_social</option></select>
      <input name="shared_location" placeholder="Where shared? WhatsApp group, Facebook page, etc." className="rounded-md border px-3 py-2" />
      <input name="purpose" placeholder="Purpose / requirement" className="rounded-md border px-3 py-2" />
      <textarea name="requirement_notes" placeholder="Requirement notes / user need" className="rounded-md border px-3 py-2" />
      <input type="datetime-local" name="expires_at" className="rounded-md border px-3 py-2" />
      <div className="flex gap-4 text-sm"><label><input name="can_download" type="checkbox" /> Download</label><label><input name="can_print" type="checkbox" /> Print</label></div>
      <SubmitButton>Create Secure Share</SubmitButton>
      {link && <div className="rounded-md bg-green-50 p-3 text-sm text-green-800">Secure link: <a className="underline" href={link}>{link}</a></div>}
    </form>
  );
}

export function ShareDocumentActions({ token, canDownload, canPrint }: { token: string; canDownload: boolean; canPrint: boolean }) {
  const [message, setMessage] = useState("");
  async function openSharedFile(purpose: "view" | "download" | "print") {
    try {
      const data = await api(`/api/share/${token}/document`, { purpose });
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to open file");
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => openSharedFile("view")} className="rounded-md bg-ixi-blue px-4 py-2 text-sm font-semibold text-white">View File</button>
        {canDownload && <button type="button" onClick={() => openSharedFile("download")} className="rounded-md border px-4 py-2 text-sm font-semibold">Download</button>}
        {canPrint && <button type="button" onClick={() => openSharedFile("print")} className="rounded-md border px-4 py-2 text-sm font-semibold">Print</button>}
      </div>
      {message && <p className="text-sm text-red-600">{message}</p>}
    </div>
  );
}

export function AdminRequestForm() {
  const router = useRouter();
  return (
    <form className="grid gap-3" onSubmit={async (e) => {
      e.preventDefault();
      await api("/api/admin-requests", Object.fromEntries(new FormData(e.currentTarget)));
      router.refresh();
    }}>
      <textarea name="reason" required minLength={10} placeholder="Why do you need admin access?" className="min-h-32 rounded-md border px-3 py-2" />
      <SubmitButton>Submit Request</SubmitButton>
    </form>
  );
}

export function ExportForm() {
  const router = useRouter();
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.currentTarget));
      await api("/api/exports", { ...fd, requested_scope: { scope: "all_accessible" }, include_files: fd.include_files === "on", include_metadata_index: true });
      router.refresh();
    }}>
      <input name="title" placeholder="Export title" className="rounded-md border px-3 py-2" defaultValue="Document Export" />
      <select name="export_format" className="rounded-md border px-3 py-2"><option value="zip">ZIP</option><option value="combined_pdf">Combined PDF</option><option value="excel_index">Excel Index</option><option value="pdf_index">PDF Index</option></select>
      <label className="text-sm"><input name="include_files" type="checkbox" defaultChecked /> Include files</label>
      <div><SubmitButton>Create Export Job</SubmitButton></div>
    </form>
  );
}
