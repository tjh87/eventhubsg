import { CreditPanel } from "@/components/CreditPanel";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAdminSession } from "@/hooks/use-admin-session";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { checkAdmin, saveFeature, useFeatures } from "@/lib/features.functions";
export const Route = createFileRoute("/admin")({ component: Admin });
const controls = [
  ["provenance", "Listing provenance", "Show source badges and check times on event details."],
  ["health", "MICE source health", "Show the 90-day performance table in MICE status."],
  [
    "districts",
    "District cards",
    "Show event counts and MRT stations when a district is selected.",
  ],
] as const;
function Admin() {
  const { session, signIn, signOut, message, pending } = useAdminSession();
  const headers = () => {
    if (!session) throw Error("Sign in required");
    return { Authorization: "Bearer " + session.access_token };
  };
  const client = useQueryClient();
  const role = useQuery({
    queryKey: ["site-admin", session?.user.id],
    gcTime: 0,
    queryFn: () => checkAdmin({ headers: headers() }),
    enabled: !!session,
    retry: false,
  });
  const flags = useFeatures();
  useEffect(() => {
    if (session && role.data === "denied") {
      void signOut("This account does not have admin access.");
    }
  }, [session, role.data, signOut]);
  const save = useMutation({
    mutationFn: (data: { key: (typeof controls)[number][0]; on: boolean }) =>
      saveFeature({ data, headers: headers() }),
    onSuccess: (data) => client.setQueryData(["site-features"], data),
  });
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 py-10">
      <div className="flex items-center justify-between">
        <Link to="/" className="text-sm text-primary">
          ← Event Hub SG
        </Link>
        {session && (
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            Sign out
          </Button>
        )}
      </div>
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          Administration
        </p>
        <h1 className="mt-2 text-2xl font-semibold">Site features</h1>
      </header>
      {session === undefined ? (
        <p>Loading…</p>
      ) : !session ? (
        <div className="space-y-3">
          {message && <p role="status">{message}</p>}
          <Button disabled={pending} onClick={() => void signIn()}>
            Sign in with Google
          </Button>
          <p className="text-sm text-muted-foreground">
            For the site administrator only. Access ends when you leave or reload this page, or
            after 15 minutes of inactivity.
          </p>
          <Link to="/privacy" className="text-sm underline">
            Privacy notice
          </Link>
        </div>
      ) : role.isPending ? (
        <p>Checking access…</p>
      ) : role.isError || role.data !== "admin" ? (
        <p>
          {role.isError
            ? "Access check failed. Reload to retry."
            : "This account does not have admin access."}
        </p>
      ) : !flags.data ? (
        <p>{flags.isError ? "Settings unavailable. Reload to retry." : "Loading settings…"}</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Site feature switches save automatically for everyone. Open pages refresh within 30
            seconds. Scheduled imports continue. Access ends after 15 minutes of inactivity.
          </p>
          <section className="divide-y rounded-xl border bg-card">
            {controls.map(([key, label, help]) => (
              <div key={key} className="flex items-center justify-between gap-5 p-5">
                <div>
                  <label htmlFor={key} className="font-semibold">
                    {label}
                  </label>
                  <p className="mt-1 text-sm text-muted-foreground">{help}</p>
                </div>
                <Switch
                  id={key}
                  checked={flags.data[key]}
                  disabled={save.isPending}
                  onCheckedChange={(on) => save.mutate({ key, on })}
                />
              </div>
            ))}
          </section>
          <p role="status" className="text-sm">
            {save.isPending
              ? "Saving…"
              : save.isError
                ? "Save failed. Reload to check settings."
                : save.isSuccess
                  ? "Saved"
                  : ""}
          </p>
          <CreditPanel user={session.user.id} headers={headers} />
        </>
      )}
    </main>
  );
}
