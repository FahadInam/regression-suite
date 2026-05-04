"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const userSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().trim().optional()
});

async function requireOwner() {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "owner") throw new Error("Owner access required");

  return user.id;
}

export async function createUserAction(formData: FormData) {
  const actorId = await requireOwner();
  const payload = userSchema.parse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    fullName: String(formData.get("fullName") ?? "")
  });

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: payload.email,
    password: payload.password,
    email_confirm: true,
    user_metadata: { full_name: payload.fullName ?? "", role: "user" }
  });
  if (error) throw new Error(error.message);

  await admin.from("activity_log").insert({
    actor_id: actorId,
    action: "create",
    entity_type: "profiles",
    entity_id: data.user?.id,
    summary: `Created user ${payload.email}`,
    metadata: { email: payload.email }
  });
  revalidatePath("/admin");
}

export async function resetPasswordAction(formData: FormData) {
  const actorId = await requireOwner();
  const userId = String(formData.get("userId") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!userId || password.length < 8) throw new Error("Password must be at least 8 characters.");

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("email").eq("id", userId).single();
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) throw new Error(error.message);

  await admin.from("activity_log").insert({
    actor_id: actorId,
    action: "reset_password",
    entity_type: "profiles",
    entity_id: userId,
    summary: `Reset password for ${profile?.email ?? userId}`,
    metadata: {}
  });
  revalidatePath("/admin");
}

export async function removeUserAction(formData: FormData) {
  const actorId = await requireOwner();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) throw new Error("Missing user id.");

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("email").eq("id", userId).single();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(error.message);

  await admin.from("activity_log").insert({
    actor_id: actorId,
    action: "delete",
    entity_type: "profiles",
    entity_id: userId,
    summary: `Removed user ${profile?.email ?? userId}`,
    metadata: {}
  });
  revalidatePath("/admin");
}
