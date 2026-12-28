import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Button } from "./ui/button";

export function PrivacyLink({ compact = false }: { compact?: boolean }) {
  return (
    <Button
      asChild
      variant="ghost"
      size={compact ? "icon" : "sm"}
      className={compact ? "size-7 rounded" : "h-8 px-2"}
      title="Privacy notice"
    >
      <Link to="/privacy" aria-label="Privacy notice">
        <ShieldCheck className="size-4" />
        {!compact && "Privacy"}
      </Link>
    </Button>
  );
}
