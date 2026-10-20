import { useEffect, useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { eventImageCandidates } from "@/lib/event-images";

export function EventImage(props: { src: string | null; alt?: string; className?: string; loading?: "lazy" | "eager" }) {
  return <ImageAttempt key={props.src} {...props} />;
}

function ImageAttempt({ src, alt = "", className, loading = "lazy" }: {
  src: string | null; alt?: string; className?: string; loading?: "lazy" | "eager";
}) {
  const candidates = useMemo(() => eventImageCandidates(src), [src]);
  const [index, setIndex] = useState(0);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => {
      if (retry === 0) setRetry(1);
      else { setIndex((value) => value + 1); setRetry(0); }
      setFailed(false);
    }, 800);
    return () => clearTimeout(timer);
  }, [failed, retry]);
  const candidate = candidates[index];
  return <div className={cn("relative overflow-hidden bg-secondary", className)}>
    {!loaded && <div className="absolute inset-0 grid place-items-center text-muted-foreground" role={alt ? "img" : undefined} aria-label={alt ? `Image unavailable: ${alt}` : undefined}>
      <CalendarDays className="size-5" aria-hidden="true" />
    </div>}
    {candidate && !failed && <img key={`${index}-${retry}`} src={candidate} alt={alt} loading={loading} decoding="async" referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setFailed(true); }}
      className={cn("absolute inset-0 h-full w-full object-cover", !loaded && "opacity-0")} />}
  </div>;
}