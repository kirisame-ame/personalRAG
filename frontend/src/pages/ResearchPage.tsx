import { ArchivePage } from "../components/ArchivePage";

export function ResearchPage({ onInquire }: { onInquire: (title: string) => void }) {
  return <ArchivePage kind="research" onInquire={onInquire} />;
}
