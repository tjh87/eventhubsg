import { LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAccount } from "@/hooks/use-account";

export function AccountControl({ compact = false }: { compact?: boolean }) {
  const account = useAccount();
  if (!account.authReady)
    return <span className={cn("inline-block size-8", !compact && "w-20")} aria-hidden />;
  if (!account.signedIn) {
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
            {!compact && "Sign in"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Sign in to EventHubSG</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => void account.signIn("google")}>
            Continue with Google
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void account.signIn("lovable")}>
            Sign in with Lovable
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  return (
    <Button
      variant="outline"
      size={compact ? "icon" : "sm"}
      aria-label="Sign out"
      tooltip="Sign out on this device"
      onClick={() => void account.signOut()}
      className={compact ? "size-7" : "h-8 px-2"}
    >
      <LogOut className="size-4" />
      {!compact && "Sign out"}
    </Button>
  );
}
