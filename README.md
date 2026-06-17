# IXI Document Management Portal - Hostinger MySQL v3

This project is the Hostinger Node.js/Web Apps MVP for IXI Document Management Portal. Supabase runtime has been removed. The app uses Hostinger-compatible MySQL, SMTP email OTP, optional password login, private local file storage, signed file links, and API-enforced permissions.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- Hostinger Node.js/Web Apps
- Hostinger MySQL 8.x
- SMTP email OTP login
- Optional password login using `user_password_credentials`
- Private file storage under `HOSTINGER_UPLOAD_DIR`
- MySQL permission helper functions from schema v3

## Important Schema Rule

Use schema v3 on a fresh database:

```text
hostinger_mysql_schema.sql
```

This file creates:

- OTP, sessions, password credentials, password reset/history, login attempts
- profiles, document_nodes, document_types, document_statuses
- documents, document_files, document_admin_permissions, document_shares
- audit_logs, email_notifications, export_jobs, export_job_items, portal_settings
- views: `profiles_safe`, `document_node_tree`, `document_node_counts`, `document_node_tree_with_counts`, `audit_logs_display`
- permission helper functions:
  - `can_view_document(user_id, document_id)`
  - `can_download_document(user_id, document_id)`
  - `can_print_document(user_id, document_id)`
  - `can_edit_document(user_id, document_id)`
  - `can_delete_document(user_id, document_id)`
  - `can_share_document(user_id, document_id)`

## Runtime Notes

Some files still use paths like `lib/supabase/server.ts`. These are compatibility shims only. They return the Hostinger MySQL adapter and do not load Supabase packages or call Supabase services.

Permissions are enforced in API routes through the MySQL helper functions. Because MySQL does not have Supabase RLS, do not bypass the API routes for document access.

## Hostinger Deployment Steps

1. Create a MySQL database and database user in Hostinger hPanel.
2. Open phpMyAdmin for that database.
3. Run `hostinger_mysql_schema.sql` on a fresh database.
4. Create a Hostinger email account such as `info@yourdomain.com`.
5. Open Hostinger Node.js/Web Apps and create a new app.
6. Upload this project or connect it through GitHub.
7. Set all environment variables from `.env.example`.
8. Run:

```bash
npm install
npm run build
npm run start
```

If Hostinger asks for only one start command, use:

```bash
npm run start
```

## Environment Variables

```env
NEXT_PUBLIC_SITE_URL=https://dms.yourdomain.com
DATABASE_URL=mysql://DB_USER:DB_PASSWORD@DB_HOST:3306/DB_NAME
DB_CONNECTION_LIMIT=10

HOSTINGER_UPLOAD_DIR=./private_uploads
FILE_SIGNING_SECRET=replace-with-a-long-random-secret-at-least-32-chars

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=info@yourdomain.com
SMTP_PASS=your_email_password
SMTP_FROM="IXI Document Portal <info@yourdomain.com>"

OTP_EXPIRY_MINUTES=10
SESSION_DAYS=14
PASSWORD_MIN_LENGTH=10
PASSWORD_FAILED_ATTEMPT_LIMIT=5
PASSWORD_LOCK_MINUTES=30
BCRYPT_ROUNDS=12
```

`FILE_SIGNING_SECRET` is mandatory in production. Keep it secret and long.

## First Superadmin

The first user who logs in successfully with email OTP is created as `superadmin`. Later users are created as `user`.

Superadmin can:

- approve/reject Admin access requests
- change roles
- set optional password credentials for users
- view audit logs and email notification queue

## Optional Password Login

Email OTP remains the default login. Password login works only when a Superadmin sets a password for a user. Password hashes are stored in `user_password_credentials` using bcrypt.

Password login records:

- `login_attempts`
- `sessions.auth_method = 'password'`
- `audit_logs.action = 'password_login'`
- lockout fields after repeated failed attempts

## Private File Storage

Files are stored under:

```text
HOSTINGER_UPLOAD_DIR
```

Recommended VPS path:

```text
/home/your-user/ixi-private-uploads
```

Managed Node.js/Web Apps can use:

```text
./private_uploads
```

Never put private documents in `public/`. File access must happen through `/api/files` signed links only.

## Local Test

Create `.env.local` from `.env.example`, set `DATABASE_URL`, then run:

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

If SMTP variables are missing locally, OTP is printed in the terminal for testing.

## Phase 2 Items

- Actual export worker for ZIP/combined PDF/Excel/PDF index
- Email delivery worker retries for `email_notifications`
- Password reset email flow
- Virus scanning worker for `document_files`
- Advanced document version replacement UI
