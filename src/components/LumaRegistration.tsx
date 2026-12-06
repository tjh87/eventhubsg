import { Check, Link2, LogIn, RotateCcw } from "lucide-react";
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

export function LumaStatusDot({ event, className }: { event: LumaLinkedEvent; className?: string }) {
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
  if (!luma.authReady) return <span className={cn("inline-block size-8", !compact && "w-20")} aria-hidden />;
  if (!luma.signedIn) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size={compact ? "icon" : "sm"}
            aria-label="Sign in for private Luma status"
            tooltip="Sign in to see your private Luma registration and approval dots."
            className={compact ? "size-7" : "h-8 px-2"}
          >
            <LogIn className="size-4" />{!compact && "Luma"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Sign in for Luma status</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => void luma.signIn("google")}>Continue with Google</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void luma.signIn("lovable")}>Sign in with Lovable</DropdownMenuItem>
          <DropdownMenuSeparator />
          <p className="px-2 py-1.5 text-[11px] leading-relaxed text-muted-foreground">Your registration dots are visible only to your signed-in account.</p>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  if (!luma.connected) {
    return (
      <Button
        variant="outline"
        size={compact ? "icon" : "sm"}
        disabled={luma.connecting}
        onClick={luma.connect}
        aria-label="Connect my saved Luma feed"
        tooltip="Connect the Luma calendar saved for this site. Only you can see its registration dots."
        className={compact ? "size-7" : "h-8 px-2"}
      >
        <Link2 className="size-4" />{!compact && (luma.connecting ? "Connecting" : "Connect Luma")}
      </Button>
    );
  }
  return (
    <span
      title={`${luma.count} Luma registrations · green = approved, yellow = registered`}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded border border-go/40 bg-go/10 px-2 font-mono text-[10px] text-go", compact && "size-7 justify-center px-0")}
    >
      <Check className="size-3.5" />{!compact && `${luma.count} Luma`}
    </span>
  );
}
