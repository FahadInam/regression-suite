"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AccountPage() {
  const router = useRouter();
  const supabase = createClient();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function updatePassword(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error ? error.message : "Password updated.");
    if (!error) setPassword("");
  }

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Account</h1>
            <p className="text-sm text-muted-foreground">Update your own password.</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/dashboard")}>Dashboard</Button>
        </header>
        <form onSubmit={updatePassword} className="space-y-4 rounded-lg border bg-white p-5">
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input id="password" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
          <Button>
            <Save className="mr-2 h-4 w-4" />
            Save password
          </Button>
        </form>
      </div>
    </main>
  );
}
