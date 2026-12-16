import { cn } from "@/lib/utils";

export default function SectionLabel({
  as: Tag = "p",
  className,
  children,
}: {
  as?: "h2" | "p";
  className?: string;
  children: string;
}) {
  return (
    <Tag
      className={cn(
        "text-lg font-medium uppercase before:mr-[.55em] before:inline-block before:size-[.32em] before:rotate-45 before:bg-current before:align-[.13em] before:content-['']",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
