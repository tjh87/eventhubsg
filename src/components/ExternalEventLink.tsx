import type { ComponentProps, ReactNode } from "react";
import { externalEventHref } from "@/lib/event-urls";

type Props = Omit<ComponentProps<"a">, "href" | "target" | "rel"> & {
  href: string;
  fallback?: ReactNode;
};

export function ExternalEventLink({ href, fallback = null, ...props }: Props) {
  const safeHref = externalEventHref(href);
  return safeHref ? (
    <a {...props} href={safeHref} target="_blank" rel="noopener noreferrer" />
  ) : (
    fallback
  );
}
