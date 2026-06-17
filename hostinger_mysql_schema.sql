-- IXI Document Management Portal - Hostinger MySQL Schema v3 Full
-- Target: Hostinger Node.js/Web Apps + MySQL 8.x
-- Run on a fresh database from phpMyAdmin > SQL.
-- Important: MySQL has no Supabase RLS. Keep all permission checks in Next.js API routes.
-- This schema provides permission helper functions that the API can call.
-- v3 adds hybrid authentication: Email OTP + optional password login.

set names utf8mb4;
set time_zone = '+00:00';

create table if not exists profiles (
  id char(36) primary key,
  full_name varchar(255) null,
  email varchar(255) not null,
  mobile varchar(50) null,
  role enum('superadmin','admin','user') not null default 'user',
  status enum('active','inactive','blocked') not null default 'active',
  avatar_url text null,
  organization_name varchar(255) null,
  state varchar(100) null,
  district varchar(100) null,
  address text null,
  profile_completed tinyint(1) not null default 0,
  email_verified_at datetime null,
  last_login_at datetime null,
  last_seen_at datetime null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  unique key uq_profiles_email (email),
  index idx_profiles_role_status (role, status),
  index idx_profiles_profile_completed (profile_completed),
  index idx_profiles_email_verified (email_verified_at)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists auth_otps (
  id char(36) primary key,
  email varchar(255) not null,
  token_hash char(64) not null,
  purpose enum('login','share_verify','passwordless','password_reset','set_password') not null default 'login',
  attempts int not null default 0,
  max_attempts int not null default 5,
  used_at datetime null,
  expires_at datetime not null,
  created_at datetime not null default current_timestamp,
  index idx_auth_otps_email_purpose (email, purpose),
  index idx_auth_otps_expires (expires_at),
  index idx_auth_otps_token_hash (token_hash)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists sessions (
  id char(36) primary key,
  user_id char(36) not null,
  token_hash char(64) not null,
  ip_address varchar(100) null,
  user_agent text null,
  auth_method enum('otp','password','share_token','system') not null default 'otp',
  revoked_at datetime null,
  expires_at datetime not null,
  created_at datetime not null default current_timestamp,
  unique key uq_sessions_token_hash (token_hash),
  index idx_sessions_user (user_id),
  index idx_sessions_expiry (expires_at),
  constraint fk_sessions_profile foreign key (user_id) references profiles(id) on delete cascade
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists user_password_credentials (
  user_id char(36) primary key,
  password_hash varchar(255) not null,
  password_algorithm enum('argon2id','bcrypt') not null default 'argon2id',
  password_pepper_id varchar(100) null,
  password_set_at datetime not null default current_timestamp,
  password_changed_at datetime null,
  must_change_password tinyint(1) not null default 0,
  failed_login_attempts int not null default 0,
  locked_until datetime null,
  last_password_login_at datetime null,
  created_by char(36) null,
  updated_by char(36) null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  index idx_password_credentials_locked (locked_until),
  index idx_password_credentials_must_change (must_change_password),
  constraint fk_password_credentials_user foreign key (user_id) references profiles(id) on delete cascade,
  constraint fk_password_credentials_created_by foreign key (created_by) references profiles(id) on delete set null,
  constraint fk_password_credentials_updated_by foreign key (updated_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists password_reset_tokens (
  id char(36) primary key,
  user_id char(36) not null,
  token_hash char(64) not null,
  purpose enum('set_password','reset_password','change_password') not null default 'reset_password',
  requested_by char(36) null,
  ip_address varchar(100) null,
  user_agent text null,
  used_at datetime null,
  revoked_at datetime null,
  expires_at datetime not null,
  created_at datetime not null default current_timestamp,
  unique key uq_password_reset_token_hash (token_hash),
  index idx_password_reset_user (user_id),
  index idx_password_reset_expiry (expires_at),
  constraint fk_password_reset_user foreign key (user_id) references profiles(id) on delete cascade,
  constraint fk_password_reset_requested_by foreign key (requested_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists password_history (
  id char(36) primary key,
  user_id char(36) not null,
  password_hash varchar(255) not null,
  password_algorithm enum('argon2id','bcrypt') not null default 'argon2id',
  changed_by char(36) null,
  changed_at datetime not null default current_timestamp,
  index idx_password_history_user_changed (user_id, changed_at),
  constraint fk_password_history_user foreign key (user_id) references profiles(id) on delete cascade,
  constraint fk_password_history_changed_by foreign key (changed_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists login_attempts (
  id char(36) primary key,
  email varchar(255) not null,
  user_id char(36) null,
  login_method enum('otp','password') not null,
  success tinyint(1) not null default 0,
  failure_reason varchar(255) null,
  ip_address varchar(100) null,
  user_agent text null,
  created_at datetime not null default current_timestamp,
  index idx_login_attempts_email_created (email, created_at),
  index idx_login_attempts_user_created (user_id, created_at),
  index idx_login_attempts_method_success (login_method, success),
  constraint fk_login_attempts_user foreign key (user_id) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists document_nodes (
  id char(36) primary key,
  parent_id char(36) null,
  name varchar(255) not null,
  slug varchar(255) not null,
  description text null,
  node_kind enum('folder','branch','department','class','category','project','case','property','location','year','other') not null default 'folder',
  icon varchar(100) null,
  color varchar(50) null,
  metadata json null,
  is_active tinyint(1) not null default 1,
  sort_order int not null default 100,
  created_by char(36) null,
  updated_by char(36) null,
  renamed_at datetime null,
  moved_at datetime null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  unique key uq_document_nodes_slug (slug),
  unique key uq_document_nodes_parent_name (parent_id, name),
  index idx_document_nodes_parent (parent_id),
  index idx_document_nodes_active_sort (is_active, sort_order),
  index idx_document_nodes_kind (node_kind),
  constraint fk_document_nodes_parent foreign key (parent_id) references document_nodes(id) on delete restrict,
  constraint fk_document_nodes_created_by foreign key (created_by) references profiles(id) on delete set null,
  constraint fk_document_nodes_updated_by foreign key (updated_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists document_types (
  id char(36) primary key,
  name varchar(255) not null,
  slug varchar(255) not null,
  description text null,
  is_active tinyint(1) not null default 1,
  sort_order int not null default 100,
  created_by char(36) null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  unique key uq_document_types_name (name),
  unique key uq_document_types_slug (slug),
  index idx_document_types_active_sort (is_active, sort_order),
  constraint fk_document_types_created_by foreign key (created_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists document_statuses (
  id char(36) primary key,
  name varchar(255) not null,
  slug varchar(255) not null,
  description text null,
  is_active tinyint(1) not null default 1,
  sort_order int not null default 100,
  created_by char(36) null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  unique key uq_document_statuses_name (name),
  unique key uq_document_statuses_slug (slug),
  index idx_document_statuses_active_sort (is_active, sort_order),
  constraint fk_document_statuses_created_by foreign key (created_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists documents (
  id char(36) primary key,
  node_id char(36) not null,
  document_type_id char(36) not null,
  document_status_id char(36) not null,
  title varchar(500) not null,
  document_date date not null,
  description text not null,
  related_person_company varchar(500) not null,
  state varchar(100) null,
  district varchar(100) null,
  tehsil varchar(100) null,
  village varchar(100) null,
  visibility enum('private','unlisted','public') not null default 'private',
  can_download tinyint(1) not null default 0,
  can_print tinyint(1) not null default 0,
  is_sensitive tinyint(1) not null default 0,
  valid_from date not null,
  valid_upto date null,
  tags json null,
  reference_no varchar(255) null,
  remarks text null,
  version_no int not null default 1,
  uploaded_by char(36) not null,
  last_edited_by char(36) null,
  is_upload_complete tinyint(1) not null default 0,
  upload_failed_at datetime null,
  upload_error text null,
  is_deleted tinyint(1) not null default 0,
  deleted_at datetime null,
  deleted_by char(36) null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  index idx_documents_node (node_id),
  index idx_documents_type (document_type_id),
  index idx_documents_status_id (document_status_id),
  index idx_documents_upload (uploaded_by),
  index idx_documents_visibility (visibility),
  index idx_documents_status_visibility (is_deleted, is_upload_complete, visibility),
  index idx_documents_location (state, district, tehsil, village),
  index idx_documents_date (document_date),
  index idx_documents_validity (valid_from, valid_upto),
  fulltext index idx_documents_search (title, description, related_person_company, state, district, tehsil, village, reference_no),
  constraint fk_documents_node foreign key (node_id) references document_nodes(id) on delete restrict,
  constraint fk_documents_type foreign key (document_type_id) references document_types(id) on delete restrict,
  constraint fk_documents_status foreign key (document_status_id) references document_statuses(id) on delete restrict,
  constraint fk_documents_uploaded_by foreign key (uploaded_by) references profiles(id) on delete restrict,
  constraint fk_documents_last_edited_by foreign key (last_edited_by) references profiles(id) on delete set null,
  constraint fk_documents_deleted_by foreign key (deleted_by) references profiles(id) on delete set null,
  constraint chk_documents_validity check (valid_upto is null or valid_upto >= valid_from)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists document_files (
  id char(36) primary key,
  document_id char(36) not null,
  storage_bucket varchar(100) not null default 'hostinger-private',
  storage_provider enum('hostinger_local','s3','other') not null default 'hostinger_local',
  storage_object_path varchar(1000) not null,
  original_file_name varchar(500) not null,
  safe_file_name varchar(500) null,
  file_mime_type varchar(255) not null,
  file_size_bytes bigint not null,
  file_checksum_sha256 char(64) null,
  file_extension varchar(30) null,
  is_current tinyint(1) not null default 0,
  is_deleted tinyint(1) not null default 0,
  virus_scan_status enum('not_scanned','clean','infected','failed') not null default 'not_scanned',
  virus_scan_result text null,
  uploaded_by char(36) not null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  unique key uq_document_files_storage_path (storage_object_path),
  index idx_document_files_document (document_id),
  index idx_document_files_current (document_id, is_current, is_deleted),
  index idx_document_files_uploaded_by (uploaded_by),
  constraint fk_document_files_document foreign key (document_id) references documents(id) on delete cascade,
  constraint fk_document_files_uploaded_by foreign key (uploaded_by) references profiles(id) on delete restrict,
  constraint chk_document_files_size check (file_size_bytes > 0)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists document_admin_permissions (
  id char(36) primary key,
  document_id char(36) not null,
  admin_user_id char(36) not null,
  can_view tinyint(1) not null default 1,
  can_download tinyint(1) not null default 0,
  can_print tinyint(1) not null default 0,
  can_edit tinyint(1) not null default 0,
  can_delete tinyint(1) not null default 0,
  can_share tinyint(1) not null default 0,
  granted_by char(36) null,
  expires_at datetime null,
  revoked_at datetime null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  unique key uq_doc_admin_permission (document_id, admin_user_id),
  index idx_doc_admin_permissions_user (admin_user_id),
  index idx_doc_admin_permissions_active (document_id, admin_user_id, revoked_at, expires_at),
  constraint fk_doc_admin_permissions_document foreign key (document_id) references documents(id) on delete cascade,
  constraint fk_doc_admin_permissions_user foreign key (admin_user_id) references profiles(id) on delete cascade,
  constraint fk_doc_admin_permissions_granted_by foreign key (granted_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists document_shares (
  id char(36) primary key,
  document_id char(36) not null,
  shared_by char(36) not null,
  shared_with_user_id char(36) null,
  shared_with_name varchar(255) null,
  shared_with_email varchar(255) null,
  shared_with_mobile varchar(50) null,
  share_method enum('email','whatsapp','facebook','copy_link','other_social','manual') not null default 'copy_link',
  shared_location varchar(255) null,
  share_token_hash char(64) null,
  token_hint varchar(20) null,
  can_view tinyint(1) not null default 1,
  can_download tinyint(1) not null default 0,
  can_print tinyint(1) not null default 0,
  can_edit tinyint(1) not null default 0,
  can_delete tinyint(1) not null default 0,
  can_share tinyint(1) not null default 0,
  purpose text null,
  requirement_notes text null,
  expires_at datetime null,
  revoked_at datetime null,
  revoked_by char(36) null,
  opened_count int not null default 0,
  downloaded_count int not null default 0,
  printed_count int not null default 0,
  last_opened_at datetime null,
  last_accessed_at datetime null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  unique key uq_document_shares_token_hash (share_token_hash),
  index idx_document_shares_document (document_id),
  index idx_document_shares_user (shared_with_user_id),
  index idx_document_shares_email (shared_with_email),
  index idx_document_shares_token (share_token_hash),
  index idx_document_shares_active_user (document_id, shared_with_user_id, revoked_at, expires_at),
  constraint fk_document_shares_document foreign key (document_id) references documents(id) on delete cascade,
  constraint fk_document_shares_shared_by foreign key (shared_by) references profiles(id) on delete restrict,
  constraint fk_document_shares_user foreign key (shared_with_user_id) references profiles(id) on delete cascade,
  constraint fk_document_shares_revoked_by foreign key (revoked_by) references profiles(id) on delete set null,
  constraint chk_document_shares_recipient check (
    shared_with_user_id is not null
    or shared_with_email is not null
    or shared_with_mobile is not null
    or shared_with_name is not null
    or share_token_hash is not null
  )
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists admin_requests (
  id char(36) primary key,
  user_id char(36) not null,
  reason text not null,
  status enum('pending','approved','rejected','cancelled') not null default 'pending',
  reviewed_by char(36) null,
  reviewed_at datetime null,
  reviewer_notes text null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  index idx_admin_requests_user (user_id),
  index idx_admin_requests_status (status),
  constraint fk_admin_requests_user foreign key (user_id) references profiles(id) on delete cascade,
  constraint fk_admin_requests_reviewed_by foreign key (reviewed_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists audit_logs (
  id char(36) primary key,
  actor_user_id char(36) null,
  actor_role varchar(50) null,
  action enum(
    'login',
    'failed_login',
    'logout',
    'admin_request_created',
    'admin_request_approved',
    'admin_request_rejected',
    'document_uploaded',
    'document_updated',
    'document_deleted',
    'document_viewed',
    'document_downloaded',
    'document_printed',
    'document_shared',
    'visibility_changed',
    'file_replaced',
    'role_changed',
    'password_set',
    'password_changed',
    'password_reset_requested',
    'password_reset_completed',
    'password_login',
    'otp_login',
    'account_locked',
    'settings_updated',
    'export_requested',
    'export_downloaded',
    'export_failed',
    'security_alert'
  ) not null,
  document_id char(36) null,
  document_file_id char(36) null,
  share_id char(36) null,
  export_job_id char(36) null,
  ip_address varchar(100) null,
  user_agent text null,
  metadata json null,
  created_at datetime not null default current_timestamp,
  timestamp_utc datetime generated always as (created_at) stored,
  timestamp_ist datetime generated always as (date_add(created_at, interval 330 minute)) stored,
  index idx_audit_actor (actor_user_id),
  index idx_audit_action (action),
  index idx_audit_document (document_id),
  index idx_audit_file (document_file_id),
  index idx_audit_share (share_id),
  index idx_audit_export (export_job_id),
  index idx_audit_created (created_at),
  constraint fk_audit_actor foreign key (actor_user_id) references profiles(id) on delete set null,
  constraint fk_audit_document foreign key (document_id) references documents(id) on delete set null,
  constraint fk_audit_file foreign key (document_file_id) references document_files(id) on delete set null,
  constraint fk_audit_share foreign key (share_id) references document_shares(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists email_notifications (
  id char(36) primary key,
  notification_type enum('upload','download','print','share','delete','admin_request','role_change','password_reset','password_changed','login_alert','security_alert','export','settings') not null,
  delivery_status enum('pending','processing','sent','failed','skipped') not null default 'pending',
  recipient_email varchar(255) not null,
  recipient_user_id char(36) null,
  document_id char(36) null,
  document_file_id char(36) null,
  share_id char(36) null,
  audit_log_id char(36) null,
  subject varchar(500) not null,
  template_key varchar(100) null,
  provider varchar(100) null,
  provider_message_id varchar(255) null,
  payload json null,
  retry_count int not null default 0,
  max_attempts int not null default 5,
  next_attempt_at datetime null,
  sent_at datetime null,
  failed_at datetime null,
  error_message text null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  index idx_email_notifications_status (delivery_status, next_attempt_at),
  index idx_email_notifications_type (notification_type),
  index idx_email_notifications_recipient (recipient_email),
  index idx_email_notifications_document (document_id),
  constraint fk_email_recipient_user foreign key (recipient_user_id) references profiles(id) on delete set null,
  constraint fk_email_document foreign key (document_id) references documents(id) on delete set null,
  constraint fk_email_document_file foreign key (document_file_id) references document_files(id) on delete set null,
  constraint fk_email_share foreign key (share_id) references document_shares(id) on delete set null,
  constraint fk_email_audit foreign key (audit_log_id) references audit_logs(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists export_jobs (
  id char(36) primary key,
  requested_by char(36) not null,
  title varchar(500) not null,
  export_format enum('zip','combined_pdf','excel_index','pdf_index') not null default 'zip',
  requested_scope json null,
  include_files tinyint(1) not null default 1,
  include_metadata_index tinyint(1) not null default 1,
  include_audit_summary tinyint(1) not null default 0,
  status enum('queued','processing','completed','failed','expired','cancelled') not null default 'queued',
  progress_percent int not null default 0,
  total_items int not null default 0,
  processed_items int not null default 0,
  storage_bucket varchar(100) not null default 'hostinger-private',
  storage_object_path varchar(1000) null,
  file_size_bytes bigint null,
  error_message text null,
  downloaded_count int not null default 0,
  last_downloaded_at datetime null,
  started_at datetime null,
  completed_at datetime null,
  expires_at datetime null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  index idx_export_jobs_requested_by (requested_by),
  index idx_export_jobs_status (status),
  index idx_export_jobs_created (created_at),
  constraint fk_export_jobs_requested_by foreign key (requested_by) references profiles(id) on delete restrict,
  constraint chk_export_jobs_progress check (progress_percent >= 0 and progress_percent <= 100)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists export_job_items (
  id char(36) primary key,
  export_job_id char(36) not null,
  document_id char(36) null,
  document_file_id char(36) null,
  item_type enum('document_file','metadata_index','audit_summary','cover_page','error') not null default 'document_file',
  source_storage_path varchar(1000) null,
  output_path varchar(1000) null,
  status enum('queued','processing','completed','failed','skipped') not null default 'queued',
  error_message text null,
  sort_order int not null default 100,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  index idx_export_job_items_job (export_job_id),
  index idx_export_job_items_document (document_id),
  index idx_export_job_items_status (status),
  constraint fk_export_items_job foreign key (export_job_id) references export_jobs(id) on delete cascade,
  constraint fk_export_items_document foreign key (document_id) references documents(id) on delete set null,
  constraint fk_export_items_file foreign key (document_file_id) references document_files(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists portal_settings (
  `key` varchar(100) primary key,
  value json not null,
  is_public tinyint(1) not null default 0,
  description text null,
  updated_by char(36) null,
  created_at datetime not null default current_timestamp,
  updated_at datetime not null default current_timestamp on update current_timestamp,
  index idx_portal_settings_public (is_public),
  constraint fk_portal_settings_updated_by foreign key (updated_by) references profiles(id) on delete set null
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

drop view if exists document_node_tree_with_counts;
drop view if exists document_node_tree;
drop view if exists document_node_counts;
drop view if exists audit_logs_display;
drop view if exists profiles_safe;

create view profiles_safe as
select
  p.id,
  p.full_name,
  p.email,
  p.mobile,
  p.role,
  p.status,
  p.avatar_url,
  p.organization_name,
  p.state,
  p.district,
  p.address,
  p.profile_completed,
  p.email_verified_at,
  p.last_login_at,
  p.last_seen_at,
  case when c.user_id is null then 0 else 1 end as has_password,
  coalesce(c.must_change_password, 0) as must_change_password,
  c.locked_until,
  p.created_at,
  p.updated_at
from profiles p
left join user_password_credentials c on c.user_id = p.id;

create view document_node_counts as
select
  n.id as node_id,
  count(d.id) as total_documents,
  sum(case when d.visibility = 'public' then 1 else 0 end) as public_documents,
  sum(case when d.visibility = 'private' then 1 else 0 end) as private_documents,
  sum(case when d.visibility = 'unlisted' then 1 else 0 end) as unlisted_documents,
  sum(case when d.is_sensitive = 1 then 1 else 0 end) as sensitive_documents
from document_nodes n
left join documents d
  on d.node_id = n.id
  and d.is_deleted = 0
  and d.is_upload_complete = 1
group by n.id;

create view document_node_tree as
with recursive tree as (
  select
    id,
    parent_id,
    name,
    slug,
    description,
    node_kind,
    icon,
    color,
    metadata,
    is_active,
    sort_order,
    created_by,
    renamed_at,
    moved_at,
    created_at,
    updated_at,
    cast(name as char(2000)) as full_path,
    0 as level,
    cast(lpad(sort_order, 6, '0') as char(2000)) as path_sort
  from document_nodes
  where parent_id is null
  union all
  select
    c.id,
    c.parent_id,
    c.name,
    c.slug,
    c.description,
    c.node_kind,
    c.icon,
    c.color,
    c.metadata,
    c.is_active,
    c.sort_order,
    c.created_by,
    c.renamed_at,
    c.moved_at,
    c.created_at,
    c.updated_at,
    cast(concat(t.full_path, ' / ', c.name) as char(2000)) as full_path,
    t.level + 1 as level,
    cast(concat(t.path_sort, '.', lpad(c.sort_order, 6, '0')) as char(2000)) as path_sort
  from document_nodes c
  join tree t on t.id = c.parent_id
)
select * from tree;

create view document_node_tree_with_counts as
select
  t.*,
  coalesce(c.total_documents, 0) as total_documents,
  coalesce(c.public_documents, 0) as public_documents,
  coalesce(c.private_documents, 0) as private_documents,
  coalesce(c.unlisted_documents, 0) as unlisted_documents,
  coalesce(c.sensitive_documents, 0) as sensitive_documents
from document_node_tree t
left join document_node_counts c on c.node_id = t.id;

create view audit_logs_display as
select
  a.*,
  p.email as actor_email,
  p.full_name as actor_name,
  d.title as document_title,
  f.original_file_name as document_file_name
from audit_logs a
left join profiles p on p.id = a.actor_user_id
left join documents d on d.id = a.document_id
left join document_files f on f.id = a.document_file_id;

drop function if exists user_role;
drop function if exists share_is_active;
drop function if exists can_view_document;
drop function if exists can_download_document;
drop function if exists can_print_document;
drop function if exists can_edit_document;
drop function if exists can_delete_document;
drop function if exists can_share_document;
drop function if exists can_password_login;
drop function if exists active_superadmin_count;

delimiter $$

create function user_role(p_user_id char(36))
returns varchar(50)
not deterministic
reads sql data
begin
  declare v_role varchar(50);
  select role into v_role
  from profiles
  where id = p_user_id and status = 'active'
  limit 1;
  return v_role;
end$$

create function active_superadmin_count()
returns int
not deterministic
reads sql data
begin
  declare v_count int default 0;
  select count(*) into v_count
  from profiles
  where role = 'superadmin' and status = 'active';
  return v_count;
end$$

create function can_password_login(p_user_id char(36))
returns tinyint(1)
not deterministic
reads sql data
begin
  declare v_allowed int default 0;
  select count(*) into v_allowed
  from profiles p
  join user_password_credentials c on c.user_id = p.id
  where p.id = p_user_id
    and p.status = 'active'
    and c.password_hash is not null
    and (c.locked_until is null or c.locked_until <= utc_timestamp());
  return v_allowed > 0;
end$$

create function share_is_active(p_revoked_at datetime, p_expires_at datetime)
returns tinyint(1)
deterministic
begin
  return p_revoked_at is null and (p_expires_at is null or p_expires_at > utc_timestamp());
end$$

create function can_view_document(p_user_id char(36), p_document_id char(36))
returns tinyint(1)
not deterministic
reads sql data
begin
  declare v_role varchar(50);
  declare v_allowed int default 0;

  set v_role = user_role(p_user_id);
  if v_role = 'superadmin' then
    return 1;
  end if;

  select count(*) into v_allowed
  from documents d
  where d.id = p_document_id
    and d.is_deleted = 0
    and (
      (v_role = 'admin' and d.uploaded_by = p_user_id)
      or (d.is_upload_complete = 1 and d.visibility = 'public')
      or exists (
        select 1 from document_shares s
        where s.document_id = d.id
          and s.shared_with_user_id = p_user_id
          and s.can_view = 1
          and share_is_active(s.revoked_at, s.expires_at) = 1
      )
      or exists (
        select 1 from document_admin_permissions ap
        where ap.document_id = d.id
          and ap.admin_user_id = p_user_id
          and ap.can_view = 1
          and share_is_active(ap.revoked_at, ap.expires_at) = 1
      )
    );

  return v_allowed > 0;
end$$

create function can_download_document(p_user_id char(36), p_document_id char(36))
returns tinyint(1)
not deterministic
reads sql data
begin
  declare v_role varchar(50);
  declare v_allowed int default 0;

  set v_role = user_role(p_user_id);
  if v_role = 'superadmin' then
    return 1;
  end if;

  select count(*) into v_allowed
  from documents d
  where d.id = p_document_id
    and d.is_deleted = 0
    and d.is_upload_complete = 1
    and (
      (v_role = 'admin' and d.uploaded_by = p_user_id)
      or (d.visibility = 'public' and d.can_download = 1)
      or exists (
        select 1 from document_shares s
        where s.document_id = d.id
          and s.shared_with_user_id = p_user_id
          and s.can_download = 1
          and share_is_active(s.revoked_at, s.expires_at) = 1
      )
      or exists (
        select 1 from document_admin_permissions ap
        where ap.document_id = d.id
          and ap.admin_user_id = p_user_id
          and ap.can_download = 1
          and share_is_active(ap.revoked_at, ap.expires_at) = 1
      )
    );

  return v_allowed > 0;
end$$

create function can_print_document(p_user_id char(36), p_document_id char(36))
returns tinyint(1)
not deterministic
reads sql data
begin
  declare v_role varchar(50);
  declare v_allowed int default 0;

  set v_role = user_role(p_user_id);
  if v_role = 'superadmin' then
    return 1;
  end if;

  select count(*) into v_allowed
  from documents d
  where d.id = p_document_id
    and d.is_deleted = 0
    and d.is_upload_complete = 1
    and (
      (v_role = 'admin' and d.uploaded_by = p_user_id)
      or (d.visibility = 'public' and d.can_print = 1)
      or exists (
        select 1 from document_shares s
        where s.document_id = d.id
          and s.shared_with_user_id = p_user_id
          and s.can_print = 1
          and share_is_active(s.revoked_at, s.expires_at) = 1
      )
      or exists (
        select 1 from document_admin_permissions ap
        where ap.document_id = d.id
          and ap.admin_user_id = p_user_id
          and ap.can_print = 1
          and share_is_active(ap.revoked_at, ap.expires_at) = 1
      )
    );

  return v_allowed > 0;
end$$

create function can_edit_document(p_user_id char(36), p_document_id char(36))
returns tinyint(1)
not deterministic
reads sql data
begin
  declare v_role varchar(50);
  declare v_allowed int default 0;

  set v_role = user_role(p_user_id);
  if v_role = 'superadmin' then
    return 1;
  end if;
  if v_role <> 'admin' then
    return 0;
  end if;

  select count(*) into v_allowed
  from documents d
  where d.id = p_document_id
    and d.is_deleted = 0
    and (
      d.uploaded_by = p_user_id
      or exists (
        select 1 from document_admin_permissions ap
        where ap.document_id = d.id
          and ap.admin_user_id = p_user_id
          and ap.can_edit = 1
          and share_is_active(ap.revoked_at, ap.expires_at) = 1
      )
      or exists (
        select 1 from document_shares s
        where s.document_id = d.id
          and s.shared_with_user_id = p_user_id
          and s.can_edit = 1
          and share_is_active(s.revoked_at, s.expires_at) = 1
      )
    );

  return v_allowed > 0;
end$$

create function can_delete_document(p_user_id char(36), p_document_id char(36))
returns tinyint(1)
not deterministic
reads sql data
begin
  declare v_role varchar(50);
  declare v_allowed int default 0;

  set v_role = user_role(p_user_id);
  if v_role = 'superadmin' then
    return 1;
  end if;
  if v_role <> 'admin' then
    return 0;
  end if;

  select count(*) into v_allowed
  from documents d
  where d.id = p_document_id
    and d.is_deleted = 0
    and (
      d.uploaded_by = p_user_id
      or exists (
        select 1 from document_admin_permissions ap
        where ap.document_id = d.id
          and ap.admin_user_id = p_user_id
          and ap.can_delete = 1
          and share_is_active(ap.revoked_at, ap.expires_at) = 1
      )
      or exists (
        select 1 from document_shares s
        where s.document_id = d.id
          and s.shared_with_user_id = p_user_id
          and s.can_delete = 1
          and share_is_active(s.revoked_at, s.expires_at) = 1
      )
    );

  return v_allowed > 0;
end$$

create function can_share_document(p_user_id char(36), p_document_id char(36))
returns tinyint(1)
not deterministic
reads sql data
begin
  declare v_role varchar(50);
  declare v_allowed int default 0;

  set v_role = user_role(p_user_id);
  if v_role = 'superadmin' then
    return 1;
  end if;
  if v_role <> 'admin' then
    return 0;
  end if;

  select count(*) into v_allowed
  from documents d
  where d.id = p_document_id
    and d.is_deleted = 0
    and (
      d.uploaded_by = p_user_id
      or exists (
        select 1 from document_admin_permissions ap
        where ap.document_id = d.id
          and ap.admin_user_id = p_user_id
          and ap.can_share = 1
          and share_is_active(ap.revoked_at, ap.expires_at) = 1
      )
      or exists (
        select 1 from document_shares s
        where s.document_id = d.id
          and s.shared_with_user_id = p_user_id
          and s.can_share = 1
          and share_is_active(s.revoked_at, s.expires_at) = 1
      )
    );

  return v_allowed > 0;
end$$

delimiter ;

insert ignore into document_nodes (id, name, slug, node_kind, sort_order, metadata)
values
  (uuid(), 'Main Folder', 'main-folder', 'folder', 10, json_object()),
  (uuid(), 'General Records', 'general-records', 'folder', 20, json_object()),
  (uuid(), 'Archive', 'archive', 'folder', 999, json_object());

insert ignore into document_types (id, name, slug, sort_order)
values
  (uuid(), 'Document', 'document', 10),
  (uuid(), 'Agreement', 'agreement', 20),
  (uuid(), 'Order', 'order', 30),
  (uuid(), 'Notice', 'notice', 40),
  (uuid(), 'Report', 'report', 50),
  (uuid(), 'Receipt', 'receipt', 60),
  (uuid(), 'Identity Document', 'identity-document', 70),
  (uuid(), 'Other', 'other', 999);

insert ignore into document_statuses (id, name, slug, sort_order)
values
  (uuid(), 'Draft', 'draft', 10),
  (uuid(), 'Active', 'active', 20),
  (uuid(), 'Pending', 'pending', 30),
  (uuid(), 'Under Review', 'under-review', 40),
  (uuid(), 'Expired', 'expired', 50),
  (uuid(), 'Closed', 'closed', 60),
  (uuid(), 'Cancelled', 'cancelled', 70),
  (uuid(), 'Archived', 'archived', 80);

insert ignore into portal_settings (`key`, value, is_public, description)
values
  ('branding', json_object(
    'portal_name', 'IXI Document Management Portal',
    'logo_text', 'IXI',
    'primary_color', '#0B3A75',
    'accent_saffron', '#FF9933',
    'accent_green', '#138808'
  ), 1, 'Public branding settings'),
  ('file_access', json_object(
    'signed_url_expiry_seconds', 120,
    'max_upload_size_mb', 50,
    'allowed_extensions', json_array('pdf','jpg','jpeg','png','doc','docx','xls','xlsx','txt')
  ), 0, 'Private file access settings'),
  ('notifications', json_object(
    'upload_alert', true,
    'share_alert', true,
    'download_alert_for_sensitive', true,
    'print_alert_for_sensitive', true,
    'admin_request_alert', true
  ), 0, 'Email notification rules'),
  ('exports', json_object(
    'export_expiry_days', 7,
    'max_export_size_mb', 1024,
    'allow_combined_pdf', true,
    'allow_zip', true
  ), 0, 'Export job settings'),
  ('security', json_object(
    'otp_expiry_minutes', 10,
    'session_days', 14,
    'require_profile_completion', true,
    'allow_otp_login', true,
    'allow_password_login', true,
    'password_hash_algorithm', 'argon2id',
    'password_min_length', 10,
    'password_require_uppercase', true,
    'password_require_lowercase', true,
    'password_require_number', true,
    'password_require_symbol', true,
    'password_history_count', 5,
    'password_reset_expiry_minutes', 30,
    'password_failed_attempt_limit', 5,
    'password_lock_minutes', 30,
    'temporary_password_must_change', true
  ), 0, 'Authentication and session settings');
