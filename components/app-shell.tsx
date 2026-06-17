import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, FolderTree, Home, LockKeyhole, Mail, Settings, Share2, ShieldCheck, Upload, Users, Archive, ClipboardList } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { IxiLogo } from "@/components/logo";
import type { Profile } from "@/lib/types";

const navByRole = {
  superadmin: [
    ["Dashboard", "/dashboard", Home],
    ["Folder Tree", "/nodes", FolderTree],
    ["Documents", "/documents", FileText],
    ["Upload", "/documents/upload", Upload],
    ["Shared With Me", "/shared-with-me", Share2],
    ["Admin Requests", "/superadmin/admin-requests", ShieldCheck],
    ["Users", "/superadmin/users", Users],
    ["Roles", "/superadmin/roles", LockKeyhole],
    ["Audit Logs", "/logs/audit", ClipboardList],
    ["Email Logs", "/logs/emails", Mail],
    ["Export Jobs", "/exports", Archive],
    ["Settings", "/settings", Settings]
  ],
  admin: [
    ["Dashboard", "/dashboard", Home],
    ["Folder Tree", "/nodes", FolderTree],
    ["Documents", "/documents", FileText],
    ["Upload", "/documents/upload", Upload],
    ["Shared With Me", "/shared-with-me", Share2],
    ["Admin Request", "/admin-request", ShieldCheck],
    ["Audit Logs", "/logs/audit", ClipboardList],
    ["Export Jobs", "/exports", Archive]
  ],
  user: [
    ["Dashboard", "/dashboard", Home],
    ["Documents", "/documents", FileText],
    ["Shared With Me", "/shared-with-me", Share2],
    ["Admin Request", "/admin-request", ShieldCheck]
  ]
} as const;

async function loadProfile(): Promise<Profile> {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/login");
  const { data } = await supabase.from("profiles").select("*").eq("id", userData.user.id).single();
  if (!data) redirect("/profile-setup");
  if (data.profile_completed === false) redirect("/profile-setup");
  return data as Profile;
}

export async function AppShell({ children }: { children: React.ReactNode }) {
  const profile = await loadProfile();
  const nav = navByRole[profile.role] || navByRole.user;
  return (
    <div className="min-h-screen bg-ixi-mist">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-slate-200 bg-white p-4 lg:block">
        <IxiLogo />
        <nav className="mt-8 space-y-1">
          {nav.map(([label, href, Icon]) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-ixi-blue">
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <div className="lg:hidden"><IxiLogo compact /></div>
            <div className="hidden text-sm text-slate-500 lg:block">Secure document workspace</div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold capitalize text-ixi-blue">{profile.role}</span>
              <span className="hidden text-sm font-semibold text-ixi-ink sm:inline">{profile.full_name || profile.email}</span>
              <form action="/api/auth/logout" method="post">
                <button className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Logout</button>
              </form>
            </div>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
