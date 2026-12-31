import { useEffect, useId, useMemo, useState } from "react";
import { resolveApiUrl, type ContentEntry } from "../content";

type ContentFormModalProps = {
  open: boolean;
  kindLabel: string;
  entry: ContentEntry | null;
  saving: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void;
};

export function ContentFormModal({
  open,
  kindLabel,
  entry,
  saving,
  error,
  onCancel,
  onSubmit,
}: ContentFormModalProps) {
  const titleId = useId();
  const [url, setUrl] = useState(entry?.url || "");
  const [title, setTitle] = useState(entry?.title || "");
  const [description, setDescription] = useState(entry?.description || "");
  const [publicationDate, setPublicationDate] = useState(
    entry?.publication_date || "",
  );
  const [thumbnail, setThumbnail] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, saving, onCancel]);

  const previewUrl = useMemo(
    () =>
      thumbnail
        ? URL.createObjectURL(thumbnail)
        : entry
          ? resolveApiUrl(entry.thumbnail_url)
          : "",
    [thumbnail, entry],
  );

  useEffect(
    () => () => {
      if (thumbnail && previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [thumbnail, previewUrl],
  );

  if (!open) return null;
  const wordCount = description.trim()
    ? description.trim().split(/\s+/).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex cursor-pointer items-center justify-center overflow-y-auto bg-[rgba(21,21,21,.35)] p-4"
      role="presentation"
      onMouseDown={() => !saving && onCancel()}
    >
      <form
        className="my-auto w-full max-w-xl cursor-auto border border-[var(--line-strong)] bg-[var(--paper)] p-5 shadow-[0_12px_28px_rgba(21,21,21,.2)]"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData();
          data.set("url", url);
          data.set("title", title);
          data.set("description", description);
          data.set("publication_date", publicationDate);
          if (thumbnail) data.set("thumbnail", thumbnail);
          onSubmit(data);
        }}
      >
        <p
          id={titleId}
          className="m-0 font-mono text-xs font-semibold tracking-[.08em]"
        >
          {entry ? "EDIT" : "ADD"} {kindLabel.toUpperCase()}
        </p>
        <div className="mt-5 grid gap-4">
          <label className="grid gap-1 font-mono text-[10px] tracking-[.08em]">
            URL
            <input
              required
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              className="border border-[var(--line-strong)] bg-transparent p-3 font-sans text-sm tracking-normal"
            />
          </label>
          <label className="grid gap-1 font-mono text-[10px] tracking-[.08em]">
            TITLE
            <input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="border border-[var(--line-strong)] bg-transparent p-3 font-sans text-sm tracking-normal"
            />
          </label>
          <label className="grid gap-1 font-mono text-[10px] tracking-[.08em]">
            DATE
            <input
              required
              type="date"
              value={publicationDate}
              onChange={(event) => setPublicationDate(event.target.value)}
              className="border border-[var(--line-strong)] bg-transparent p-3 font-sans text-sm tracking-normal"
            />
          </label>
          <label className="grid gap-1 font-mono text-[10px] tracking-[.08em]">
            THUMBNAIL {entry ? "/ OPTIONAL REPLACEMENT" : ""}
            <input
              required={!entry}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) =>
                setThumbnail(event.target.files?.[0] || null)
              }
              className="border border-[var(--line-strong)] bg-transparent p-3 text-xs tracking-normal"
            />
          </label>
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Thumbnail preview"
              className="h-28 w-40 object-cover"
            />
          )}
          <label className="grid gap-1 font-mono text-[10px] tracking-[.08em]">
            <span className="flex justify-between">
              <span>SHORT DESCRIPTION</span>
              <span className={wordCount > 200 ? "text-[var(--gold-text)]" : ""}>
                {wordCount} / 200 WORDS
              </span>
            </span>
            <textarea
              required
              rows={6}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="resize-y border border-[var(--line-strong)] bg-transparent p-3 font-sans text-sm leading-6 tracking-normal"
            />
          </label>
        </div>
        {error && <p className="mt-3 text-sm text-[var(--gold-text)]">{error}</p>}
        <div className="mt-5 flex justify-end gap-3 font-mono text-[10px] tracking-[.08em]">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="border border-[var(--line-strong)] px-3 py-2"
          >
            CANCEL
          </button>
          <button
            disabled={saving || wordCount > 200}
            className="bg-[var(--gold-text)] px-3 py-2 text-[var(--paper)] disabled:opacity-40"
          >
            {saving ? "SAVING…" : "SAVE ↗"}
          </button>
        </div>
      </form>
    </div>
  );
}
