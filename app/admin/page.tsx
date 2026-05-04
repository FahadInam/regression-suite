import { redirect } from "next/navigation";
import { KeyRound, Trash2, UserPlus } from "lucide-react";
import { createUserAction, removeUserAction, resetPasswordAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";

export default async function AdminPage() {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "owner") redirect("/dashboard");

  const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
  const users = data ?? [];

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">User Administration</h1>
            <p className="text-sm text-muted-foreground">Owner-only account creation, removal, and password resets.</p>
          </div>
          <a
            href="/dashboard"
            className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted"
          >
            Dashboard
          </a>
        </header>

        <section className="rounded-lg border bg-white p-5">
          <form action={createUserAction} className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fullName">Name</Label>
              <Input id="fullName" name="fullName" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Initial password</Label>
              <Input id="password" name="password" type="password" minLength={8} required />
            </div>
            <Button>
              <UserPlus className="mr-2 h-4 w-4" />
              Add
            </Button>
          </form>
        </section>

        <section className="overflow-hidden rounded-lg border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="w-[360px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>{member.full_name || "-"}</TableCell>
                  <TableCell className="capitalize">{member.role}</TableCell>
                  <TableCell>
                    {member.role === "owner" ? (
                      <span className="text-sm text-muted-foreground">Owner account is retained.</span>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <form action={resetPasswordAction} className="flex gap-2">
                          <input type="hidden" name="userId" value={member.id} />
                          <Input name="password" type="password" minLength={8} placeholder="New password" className="w-36" required />
                          <Button size="icon" variant="outline" aria-label={`Reset password for ${member.email}`}>
                            <KeyRound className="h-4 w-4" />
                          </Button>
                        </form>
                        <form action={removeUserAction}>
                          <input type="hidden" name="userId" value={member.id} />
                          <Button size="icon" variant="destructive" aria-label={`Remove ${member.email}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </form>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      </div>
    </main>
  );
}
