# QA Task Management Platform

A Next.js 14 App Router application for collaborative QA task tracking across website modules. Supabase provides PostgreSQL, Auth, Row Level Security, and the action-level audit log.

## Features

- Email/password sign-in with no public sign-up flow.
- Owner-only user administration for creating users, removing users, and resetting passwords.
- Logged-in users can create, edit, and delete modules, QA categories, table columns, task rows, and comments.
- Per-category configurable task tables with TanStack sorting, filtering, and pagination.
- CSV export for task tables and the full activity log.
- `/account` password changes for signed-in users.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   ```

3. In Supabase SQL Editor, run `supabase/schema.sql`.

4. Create the first auth user in Supabase, then promote that profile:

   ```sql
   update public.profiles set role = 'owner' where email = 'owner@example.com';
   ```

5. Disable public sign-ups in Supabase Auth settings. All later users should be created from `/admin`.

6. Run the app:

   ```bash
   npm run dev
   ```

## Notes

- RLS grants all authenticated users full collaboration access to QA data.
- Accountability is handled by `activity_log` triggers and explicit admin action inserts.
- The service role key is used only by server actions in `/admin`; never expose it to the browser.
