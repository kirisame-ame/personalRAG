import { ArchivePage } from "../components/ArchivePage";

export function PapersPage() {
  return (
    <ArchivePage
      kind="papers"
      eyebrow="RESEARCH / SELECTED WORK"
      title={
        <>
          Papers &amp; <em className="font-serif font-normal">methods.</em>
        </>
      }
    />
  );
}
