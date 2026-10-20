import { useState } from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function HelpHint({ label, children }: { label: string; children: string }) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  return <Tooltip open={open || pinned} onOpenChange={setOpen}>
    <TooltipTrigger asChild>
      <Button variant="ghost" size="icon" tooltip={null} aria-label={`About ${label}`} className="h-6 w-6 shrink-0 text-muted-foreground" onClick={() => setPinned((value) => !value)}>
        <Info className="size-3" />
      </Button>
    </TooltipTrigger>
    <TooltipContent onEscapeKeyDown={() => { setPinned(false); setOpen(false); }} onPointerDownOutside={() => { setPinned(false); setOpen(false); }}>{children}</TooltipContent>
  </Tooltip>;
}