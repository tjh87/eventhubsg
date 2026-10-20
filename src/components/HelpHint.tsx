import { useState } from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function HelpHint({ label, children }: { label: string; children: string }) {
  const [open, setOpen] = useState(false);
  return <Tooltip open={open} onOpenChange={setOpen}>
    <TooltipTrigger asChild>
      <Button variant="ghost" size="icon" tooltip={null} aria-label={`About ${label}`} className="h-6 w-6 shrink-0 text-muted-foreground" onClick={() => setOpen((value) => !value)}>
        <Info className="size-3" />
      </Button>
    </TooltipTrigger>
    <TooltipContent>{children}</TooltipContent>
  </Tooltip>;
}