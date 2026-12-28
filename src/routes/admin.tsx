import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLumaRegistrations } from "@/hooks/use-luma-registrations";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { checkAdmin, setupAdmin, saveFeature, useFeatures } from "@/lib/features.functions";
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
  const auth = useLumaRegistrations();
  const client = useQueryClient();
  const role = useQuery({
    queryKey: ["site-admin", auth.userId],
    gcTime: 0,
    queryFn: () => checkAdmin(),
    enabled: auth.signedIn,
    retry: false,
  });
  const flags = useFeatures();
  const setup = useMutation({
    gcTime: 0,
    mutationFn: (code: string) => setupAdmin({ data: code }),
    onSuccess: async () => {
      await role.refetch();
      await flags.refetch();
      await client.invalidateQueries({ queryKey: ["my-luma-registrations"] });
    },
  });
  const save = useMutation({
    mutationFn: (data: { key: (typeof controls)[number][0]; on: boolean }) => saveFeature({ data }),
    onSuccess: (data) => client.setQueryData(["site-features"], data),
  });
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 py-10">
      <div className="flex items-center justify-between">
        <Link to="/" className="text-sm text-primary">
          ← Event Hub SG
        </Link>
        {auth.signedIn && (
          <Button variant="outline" size="sm" onClick={() => void auth.signOut()}>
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
      {!auth.authReady ? (
        <p>Loading…</p>
      ) : !auth.signedIn ? (
        <Button onClick={() => auth.signIn("google")}>Sign in with Google</Button>
      ) : role.isPending ? (
        <p>Checking access…</p>
      ) : role.data === "setup" ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setup.mutate(String(new FormData(e.currentTarget).get("code")));
            e.currentTarget.reset();
          }}
        >
          <label className="block">
            One-time administrator setup code
            <input
              required
              name="code"
              type="password"
              className="mt-2 block w-full rounded border bg-card p-2"
            />
          </label>
          <Button disabled={setup.isPending}>Activate admin access</Button>
          {setup.isError && <p role="alert">Setup failed. Check your code.</p>}
        </form>
      ) : role.data !== "admin" ? (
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
            Changes save automatically for everyone. Open pages refresh within 30 seconds. Scheduled
            imports continue.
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
        </>
      )}
    </main>
  );
}
