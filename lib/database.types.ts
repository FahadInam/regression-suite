export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: "owner" | "user";
  created_at: string;
};

export type QaModule = {
  id: string;
  release_id: string;
  source_id: string | null;
  name: string;
  description: string | null;
  is_readonly: boolean;
  created_at: string;
  created_by: string | null;
};

export type QaCategory = {
  id: string;
  module_id: string;
  source_id: string | null;
  name: string;
  position: number;
  is_readonly: boolean;
  created_at: string;
};

export type TableColumn = {
  id: string;
  category_id: string;
  source_id: string | null;
  name: string;
  key: string;
  type: "text" | "status" | "priority" | "date" | "owner";
  position: number;
  required: boolean;
  is_readonly: boolean;
};

export type TaskRow = {
  id: string;
  category_id: string;
  source_id: string | null;
  data: Record<string, Json>;
  is_readonly: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
};

export type Comment = {
  id: string;
  task_id: string;
  source_id: string | null;
  body: string;
  is_readonly: boolean;
  created_at: string;
  created_by: string | null;
  profiles?: Pick<Profile, "email" | "full_name"> | null;
};

export type Release = {
  id: string;
  name: string;
  description: string | null;
  copied_from_release_id: string | null;
  created_by: string | null;
  created_at: string;
};

export type ActivityLog = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, Json>;
  created_at: string;
  profiles?: Pick<Profile, "email" | "full_name"> | null;
};
