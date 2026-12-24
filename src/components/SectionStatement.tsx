import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export default function SectionStatement({
  as: Tag = "h2",
  id,
  className,
  children,
}: {
  as?: "h2" | "p";
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      id={id}
      className={cn(
        "text-balance font-[family-name:'Inter_Variable',Arial,sans-serif] text-7xl max-[700px]:text-[clamp(2rem,9vw,2.75rem)] font-normal leading-[1.06] tracking-[-.045em]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
