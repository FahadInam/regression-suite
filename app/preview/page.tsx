import {
  Columns3,
  Download,
  History,
  LayoutDashboard,
  MessageSquarePlus,
  Plus,
  Settings,
  Trash2,
  UserCog
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const modules = [
  { name: "Marketing Site", description: "Homepage, pricing, blog, and lead forms", active: true },
  { name: "Customer Portal", description: "Account settings and billing flows", active: false },
  { name: "Admin Console", description: "Internal moderation and reporting", active: false }
];

const activity = [
  "tasks update",
  "comments insert",
  "table_columns insert",
  "qa_categories update",
  "qa_modules insert"
];

const rows = [
  ["Hero CTA opens signup modal", "In Progress", "High", "Amina", "2"],
  ["Pricing FAQ accordion on mobile", "Passed", "Medium", "Bilal", "1"],
  ["Contact form validation messages", "Failed", "Critical", "Sara", "4"],
  ["Blog search empty state", "Not Started", "Low", "Hamza", "0"]
];

export default function PreviewPage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-md bg-primary text-primary-foreground">
              <LayoutDashboard className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-semibold">QA Task Manager</h1>
              <p className="text-sm text-muted-foreground">preview.user@example.com</p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-2">
            <Button variant="outline">
              <UserCog className="mr-2 h-4 w-4" />
              Admin
            </Button>
            <Button variant="outline">
              <History className="mr-2 h-4 w-4" />
              Activity
            </Button>
            <Button variant="outline">
              <Settings className="mr-2 h-4 w-4" />
              Account
            </Button>
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-4">
          <section className="rounded-lg border bg-white">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="font-semibold">Modules</h2>
              <Button size="icon" variant="ghost" aria-label="Add module">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-1 p-2">
              {modules.map((item) => (
                <button
                  key={item.name}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm ${item.active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                  type="button"
                >
                  <span className="block font-medium">{item.name}</span>
                  <span className="block truncate text-xs opacity-75">{item.description}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-lg border bg-white">
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <History className="h-4 w-4" />
              <h2 className="font-semibold">Activity</h2>
            </div>
            <div className="space-y-3 p-4">
              {activity.map((item, index) => (
                <div key={item} className="border-b pb-3 last:border-0">
                  <p className="text-sm">{item}</p>
                  <p className="text-xs text-muted-foreground">QA Team - {index + 1}h ago</p>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <section className="min-w-0 space-y-4">
          <div className="rounded-lg border bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
              <div>
                <h2 className="text-lg font-semibold">Marketing Site</h2>
                <p className="text-sm text-muted-foreground">Homepage, pricing, blog, and lead forms</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline">
                  <Plus className="mr-2 h-4 w-4" />
                  Category
                </Button>
                <Button variant="outline">
                  <Columns3 className="mr-2 h-4 w-4" />
                  Column
                </Button>
                <Button variant="outline">
                  <Download className="mr-2 h-4 w-4" />
                  CSV
                </Button>
                <Button variant="destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Module
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
              {["Functional", "Responsive", "Accessibility", "Regression"].map((tab, index) => (
                <button
                  key={tab}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${index === 0 ? "bg-secondary text-secondary-foreground" : "hover:bg-muted"}`}
                  type="button"
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <Input className="max-w-xs" placeholder="Filter tasks..." />
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Task
              </Button>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {["Task", "Status", "Priority", "Owner", "Comments", ""].map((head) => (
                      <TableHead key={head} className="min-w-36">
                        {head}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row[0]}>
                      <TableCell>
                        <Input value={row[0]} readOnly />
                      </TableCell>
                      <TableCell>
                        <Select value={row[1]} disabled>
                          <option>{row[1]}</option>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Select value={row[2]} disabled>
                          <option>{row[2]}</option>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input value={row[3]} readOnly />
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline">
                          <MessageSquarePlus className="mr-2 h-4 w-4" />
                          {row[4]}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <Button size="icon" variant="ghost" aria-label="Delete task">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <section className="rounded-lg border bg-white p-4">
            <h3 className="mb-3 font-semibold">Column Configuration</h3>
            <div className="flex flex-wrap gap-2">
              {["Task text", "Status status", "Priority priority", "Owner owner"].map((column) => (
                <span key={column} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  {column}
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                </span>
              ))}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
