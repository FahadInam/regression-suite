import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type ActivityItem = {
  id: string;
  created_at: string;
  action: string;
  entity_type: string;
  summary: string;
  profiles?: { email?: string | null; full_name?: string | null } | null;
};

export default async function ActivityPage() {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("activity_log")
    .select("*, profiles(email, full_name)")
    .order("created_at", { ascending: false });
  const activity = (data ?? []) as ActivityItem[];

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Activity Log</h1>
            <p className="text-sm text-muted-foreground">Every module, category, column, task, comment, and user-management action.</p>
          </div>
          <div className="flex gap-2">
            <a
              href="/dashboard"
              className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted"
            >
              Dashboard
            </a>
            <a
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(
                [
                  "Date,Actor,Action,Entity,Summary",
                  ...activity.map((item) =>
                    [
                      item.created_at,
                      item.profiles?.full_name || item.profiles?.email || "System",
                      item.action,
                      item.entity_type,
                      String(item.summary).replaceAll('"', '""')
                    ]
                      .map((value) => `"${value}"`)
                      .join(",")
                  )
                ].join("\n")
              )}`}
              download="activity-log.csv"
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Download className="mr-2 h-4 w-4" />
              CSV
            </a>
          </div>
        </header>

        <section className="overflow-hidden rounded-lg border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Summary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activity.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{new Date(item.created_at).toLocaleString()}</TableCell>
                  <TableCell>{item.profiles?.full_name || item.profiles?.email || "System"}</TableCell>
                  <TableCell>{item.action}</TableCell>
                  <TableCell>{item.entity_type}</TableCell>
                  <TableCell>{item.summary}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      </div>
    </main>
  );
}
