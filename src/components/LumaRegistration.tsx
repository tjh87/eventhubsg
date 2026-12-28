import { Check, Link2, LogIn, LogOut, RotateCcw, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { LumaLinkedEvent } from "@/lib/luma-registrations";
import { useLumaRegistrations } from "@/hooks/use-luma-registrations";

export function LumaStatusDot({
  event,
  className,
}: {
  event: LumaLinkedEvent;
  className?: string;
}) {
  const { statusFor } = useLumaRegistrations();
  const status = statusFor(event);
  if (!status) return null;
  const approved = status === "approved";
  const label = approved ? "Approved on Luma" : "Registered on Luma — approval not confirmed";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "inline-block size-4 shrink-0 rounded-full ring-4",
        approved ? "bg-go ring-go/20" : "bg-warn ring-warn/20",
        className,
      )}
    />
  );
}

export function LumaAccountControl({ compact = false }: { compact?: boolean }) {
  const luma = useLumaRegistrations();
  if (!luma.authReady)
    return <span className={cn("inline-block size-8", !compact && "w-20")} aria-hidden />;
  if (!luma.signedIn) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size={compact ? "icon" : "sm"}
            aria-label="Sign in to EventHubSG"
            tooltip="Sign in to EventHubSG"
            className={compact ? "size-7" : "h-8 px-2"}
          >
            <LogIn className="size-4" />
            {!compact && "Luma"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Sign in to EventHubSG</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => void luma.signIn("google")}>
            Continue with Google
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void luma.signIn("lovable")}>
            Sign in with Lovable
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <p className="px-2 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
            Only the site administrator can connect the saved calendar.
          </p>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  const connected = luma.state === "connected";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size={compact ? "icon" : "sm"}
          aria-label="Account and sign out"
          tooltip="Account and sign out"
          className={compact ? "size-7" : "h-8 px-2"}
        >
          {connected ? <Check className="size-4 text-go" /> : <UserRound className="size-4" />}
          {!compact && (connected ? luma.count + " Luma" : "Account")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{connected ? "Private Luma calendar" : "Signed in"}</DropdownMenuLabel>
        {connected && (
          <p className="px-2 pb-1 text-xs text-muted-foreground">
            {luma.count} registrations · Green means approved.
          </p>
        )}
        {(luma.state === "available" || connected) && (
          <DropdownMenuItem disabled={luma.connecting} onSelect={luma.connect}>
            {connected ? <RotateCcw /> : <Link2 />}
            {luma.connecting ? "Syncing…" : connected ? "Refresh Luma" : "Connect Luma"}
          </DropdownMenuItem>
        )}
        {luma.state === "error" && (
          <DropdownMenuItem onSelect={luma.retry}>Retry calendar access</DropdownMenuItem>
        )}
        {luma.state === "conflict" && (
          <p className="px-2 text-xs text-muted-foreground">
            Calendar ownership needs review. Sync is paused.
          </p>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void luma.signOut()}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
