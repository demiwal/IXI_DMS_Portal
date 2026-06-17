export type AppRole = "superadmin" | "admin" | "user";
export type DocumentVisibility = "private" | "unlisted" | "public";
export type FilePurpose = "view" | "download" | "print";

export type Profile = {
  id: string;
  full_name: string | null;
  email: string;
  mobile: string | null;
  role: AppRole;
  status: "active" | "inactive" | "blocked";
  organization_name?: string | null;
  state?: string | null;
  district?: string | null;
  address?: string | null;
  profile_completed?: boolean;
};

export type PermissionSet = {
  canView: boolean;
  canDownload: boolean;
  canPrint: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canShare: boolean;
};
