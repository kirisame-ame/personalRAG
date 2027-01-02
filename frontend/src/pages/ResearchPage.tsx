import type { MouseEventHandler } from "react";
import { ArchivePage } from "../components/ArchivePage";

export function ResearchPage({
  onInquire,
  onOpenPaper,
}: {
  onInquire: (title: string) => void;
  onOpenPaper: MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <ArchivePage
      kind="research"
      onInquire={onInquire}
      onOpenPaper={onOpenPaper}
    />
  );
}
