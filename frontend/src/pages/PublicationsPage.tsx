import { ArchivePage } from "../components/ArchivePage";

export function PublicationsPage() {
  return (
    <ArchivePage
      kind="publications"
      eyebrow="WRITING / PUBLIC RECORD"
      title={
        <>
          Notes, <em className="font-serif font-normal">publicized.</em>
        </>
      }
    />
  );
}
