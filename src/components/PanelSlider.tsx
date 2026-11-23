import { GripVertical } from "lucide-react";
import { PanelResizeHandle } from "react-resizable-panels";

/** Visible draggable slider between workspace panels: a wider hit area with a grip that lights up on hover/drag. */
export function PanelSlider() {
  return (
    <PanelResizeHandle
      aria-label="Drag to resize panels"
      className="group relative w-2.5 shrink-0 cursor-col-resize bg-border/60 transition-colors hover:bg-primary/25 data-[resize-handle-state=drag]:bg-primary/40"
    >
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border transition-colors group-hover:bg-primary/60 group-data-[resize-handle-state=drag]:bg-primary" />
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-background p-0.5 text-muted-foreground shadow-sm transition-colors group-hover:border-primary/50 group-hover:text-primary group-data-[resize-handle-state=drag]:border-primary group-data-[resize-handle-state=drag]:text-primary">
        <GripVertical className="size-3.5" />
      </span>
    </PanelResizeHandle>
  );
}
