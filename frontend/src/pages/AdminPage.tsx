import { useCallback, useEffect, useState } from "react";
import { ContentFormModal } from "../components/ContentFormModal";
import { Modal } from "../components/Modal";
import {
  getCachedContentEntries,
  getContentEntries,
  getApiBaseUrl,
  markContentStale,
  readApiError,
  type ContentEntry,
  type ContentKind,
} from "../content";

type Source = { source_file: string; file_hash: string };
type AdminTab = "documents" | ContentKind;

export function AdminPage() {
  const apiBaseUrl = getApiBaseUrl();
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [files, setFiles] = useState<Source[]>([]);
  const [entries, setEntries] = useState<Record<ContentKind, ContentEntry[]>>({
    research: getCachedContentEntries("research") ?? [],
    writings: getCachedContentEntries("writings") ?? [],
  });
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState<AdminTab>("documents");
  const [fileToRemove, setFileToRemove] = useState<string | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<ContentEntry | null>(null);
  const [editingEntry, setEditingEntry] = useState<ContentEntry | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadFiles = useCallback(async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/ingest/files`, {
        credentials: "include",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { items?: Source[] };
      setFiles(data.items ?? []);
    } catch {
      // Keep the current list if the API is unavailable.
    }
  }, [apiBaseUrl]);

  const loadEntries = useCallback(
    async (kind: ContentKind) => {
      try {
        const contentEntries = await getContentEntries(kind);
        setEntries((current) => ({ ...current, [kind]: contentEntries }));
      } catch {
        // Keep the current list if the API is unavailable.
      }
    },
    [],
  );

  const loadAll = useCallback(() => {
    void loadFiles();
    void loadEntries("research");
    void loadEntries("writings");
  }, [loadFiles, loadEntries]);

  useEffect(() => {
    void fetch(`${apiBaseUrl}/admin/session`, { credentials: "include" })
      .then((response) => {
        if (response.ok) {
          setAuthenticated(true);
          loadAll();
        }
      })
      .catch(() => undefined);
  }, [apiBaseUrl, loadAll]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    const response = await fetch(`${apiBaseUrl}/admin/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!response.ok) {
      setMessage(await readApiError(response));
      return;
    }
    setAuthenticated(true);
    setPassword("");
    setMessage("");
    loadAll();
  };

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFiles?.length) return;
    const formData = new FormData();
    Array.from(selectedFiles).forEach((file) => formData.append("files", file));
    const response = await fetch(`${apiBaseUrl}/ingest/`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });
    if (!response.ok) {
      setMessage(await readApiError(response));
      return;
    }
    const data = (await response.json().catch(() => null)) as {
      files_indexed?: number;
      files_skipped?: number;
      files_failed?: number;
      failed_files?: string[];
    } | null;
    const parts = [`${data?.files_indexed ?? 0} indexed`];
    if (data?.files_skipped) parts.push(`${data.files_skipped} skipped`);
    if (data?.files_failed) {
      parts.push(
        `${data.files_failed} failed: ${(data.failed_files ?? []).join(", ")}`,
      );
    }
    setMessage(`Documents: ${parts.join(", ")}.`);
    setSelectedFiles(null);
    void loadFiles();
  };

  const removeDocument = async (sourceFile: string) => {
    const response = await fetch(
      `${apiBaseUrl}/ingest/source/${encodeURIComponent(sourceFile)}?remove_file=true`,
      { method: "DELETE", credentials: "include" },
    );
    setMessage(
      response.ok
        ? `${sourceFile} removed.`
        : await readApiError(response),
    );
    setFileToRemove(null);
    if (response.ok) void loadFiles();
  };

  const saveEntry = async (formData: FormData) => {
    if (activeTab === "documents") return;
    setSaving(true);
    setFormError("");
    const endpoint = editingEntry
      ? `${apiBaseUrl}/content/${activeTab}/${editingEntry.id}`
      : `${apiBaseUrl}/content/${activeTab}`;
    const response = await fetch(endpoint, {
      method: editingEntry ? "PUT" : "POST",
      credentials: "include",
      body: formData,
    });
    setSaving(false);
    if (!response.ok) {
      setFormError(await readApiError(response));
      return;
    }
    setFormOpen(false);
    setEditingEntry(null);
    setMessage(`${activeTab === "research" ? "Research item" : "Writing"} saved.`);
    markContentStale(activeTab);
    void loadEntries(activeTab);
  };

  const deleteContentEntry = async () => {
    if (activeTab === "documents" || !entryToDelete) return;
    const response = await fetch(
      `${apiBaseUrl}/content/${activeTab}/${entryToDelete.id}`,
      { method: "DELETE", credentials: "include" },
    );
    if (!response.ok) {
      setMessage(await readApiError(response));
    } else {
      setMessage(`${entryToDelete.title} removed.`);
      markContentStale(activeTab);
      void loadEntries(activeTab);
    }
    setEntryToDelete(null);
  };

  if (!authenticated) {
    return (
      <section className="max-w-md py-4">
        <p className="mb-3 font-mono text-[11px] tracking-[.14em] text-[var(--gold-text)]">
          ADMIN / ACCESS
        </p>
        <h1 className="text-3xl leading-none tracking-tight sm:text-4xl">
          Manage archive
        </h1>
        <form onSubmit={login} className="mt-10 flex flex-col gap-3">
          <input
            required
            className="border border-[var(--line-strong)] bg-transparent p-3 font-mono text-xs"
            placeholder="USERNAME"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <input
            required
            className="border border-[var(--line-strong)] bg-transparent p-3 font-mono text-xs"
            placeholder="PASSWORD"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button className="cursor-pointer bg-[var(--ink)] p-3 font-mono text-xs text-[var(--paper)] hover:bg-[var(--gold-text)]">
            SIGN IN ↗
          </button>
        </form>
        {message && <p className="mt-4 text-sm text-[var(--gold-text)]">{message}</p>}
      </section>
    );
  }

  const activeEntries = activeTab === "documents" ? [] : entries[activeTab];
  return (
    <section className="max-w-4xl py-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="mb-3 font-mono text-[11px] tracking-[.14em] text-[var(--gold-text)]">
            ADMIN / ARCHIVE
          </p>
          <h1 className="text-3xl leading-none tracking-tight sm:text-4xl">
            Manage archive
          </h1>
        </div>
        <button
          onClick={() =>
            void fetch(`${apiBaseUrl}/admin/logout`, {
              method: "POST",
              credentials: "include",
            }).then(() => setAuthenticated(false))
          }
          className="font-mono text-[10px] underline hover:text-[var(--gold-text)]"
        >
          SIGN OUT
        </button>
      </div>
      <div className="mt-10 flex gap-5 border-b border-[var(--line-strong)] font-mono text-xs">
        {(["documents", "research", "writings"] as AdminTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              setMessage("");
            }}
            className={`border-0 bg-transparent px-0 pb-3 capitalize ${activeTab === tab ? "text-[var(--gold-text)] underline underline-offset-4" : "text-[var(--ink-muted)]"}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "documents" ? (
        <>
          <form
            onSubmit={upload}
            className="flex flex-wrap items-center gap-3 border-b border-[var(--line-strong)] py-5"
          >
            <label className="cursor-pointer bg-[var(--ink)] px-4 py-3 font-mono text-xs text-[var(--paper)]">
              SELECT DOCUMENT
              <input
                type="file"
                accept="application/pdf,.pdf"
                multiple
                onChange={(event) => setSelectedFiles(event.target.files)}
                className="sr-only"
              />
            </label>
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--ink-muted)]">
              {selectedFiles?.length
                ? Array.from(selectedFiles)
                    .map((file) => file.name)
                    .join(", ")
                : "No document selected"}
            </span>
            <button
              disabled={!selectedFiles?.length}
              className="bg-[var(--ink)] px-4 py-3 font-mono text-xs text-[var(--paper)] disabled:opacity-35"
            >
              UPLOAD ↗
            </button>
          </form>
          <div className="mt-8 divide-y divide-[var(--line)] border-y border-[var(--line-strong)]">
            {files.map((file) => (
              <div
                key={file.file_hash}
                className="flex items-center justify-between gap-4 py-4 font-mono text-xs"
              >
                <span className="min-w-0 break-words">{file.source_file}</span>
                <button
                  onClick={() => setFileToRemove(file.source_file)}
                  className="shrink-0 text-[var(--gold-text)] underline"
                >
                  REMOVE
                </button>
              </div>
            ))}
            {!files.length && (
              <p className="py-4 text-sm text-[var(--ink-muted)]">
                No indexed documents.
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex justify-end border-b border-[var(--line-strong)] py-5">
            <button
              onClick={() => {
                setEditingEntry(null);
                setFormError("");
                setFormOpen(true);
              }}
              className="bg-[var(--ink)] px-4 py-3 font-mono text-xs text-[var(--paper)] hover:bg-[var(--gold-text)]"
            >
              ADD {activeTab === "research" ? "RESEARCH" : "WRITING"} ↗
            </button>
          </div>
          <div className="mt-8 divide-y divide-[var(--line)] border-y border-[var(--line-strong)]">
            {activeEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-medium">
                    {entry.title}
                  </p>
                  <p className="mt-1 mb-0 truncate font-mono text-[10px] text-[var(--ink-muted)]">
                    {entry.url}
                  </p>
                </div>
                <div className="flex shrink-0 gap-3 font-mono text-[10px]">
                  <button
                    onClick={() => {
                      setEditingEntry(entry);
                      setFormError("");
                      setFormOpen(true);
                    }}
                    className="underline"
                  >
                    EDIT
                  </button>
                  <button
                    onClick={() => setEntryToDelete(entry)}
                    className="text-[var(--gold-text)] underline"
                  >
                    REMOVE
                  </button>
                </div>
              </div>
            ))}
            {!activeEntries.length && (
              <p className="py-4 text-sm text-[var(--ink-muted)]">No {activeTab} yet.</p>
            )}
          </div>
        </>
      )}
      {message && <p className="mt-4 text-sm text-[var(--gold-text)]">{message}</p>}

      <Modal
        open={fileToRemove !== null}
        title="REMOVE DOCUMENT?"
        confirmLabel="REMOVE"
        onConfirm={() => fileToRemove && void removeDocument(fileToRemove)}
        onCancel={() => setFileToRemove(null)}
      >
        <p className="m-0">
          Remove <strong>{fileToRemove}</strong> from the indexed archive and
          stored files?
        </p>
      </Modal>
      <Modal
        open={entryToDelete !== null}
        title={`REMOVE ${activeTab === "research" ? "RESEARCH ITEM" : "WRITING"}?`}
        confirmLabel="REMOVE"
        onConfirm={() => void deleteContentEntry()}
        onCancel={() => setEntryToDelete(null)}
      >
        <p className="m-0">
          Permanently remove <strong>{entryToDelete?.title}</strong>?
        </p>
      </Modal>
      {activeTab !== "documents" && formOpen && (
        <ContentFormModal
          key={editingEntry?.id || "new"}
          open={formOpen}
          kindLabel={activeTab === "research" ? "research item" : "writing"}
          entry={editingEntry}
          saving={saving}
          error={formError}
          onCancel={() => {
            setFormOpen(false);
            setEditingEntry(null);
          }}
          onSubmit={(data) => void saveEntry(data)}
        />
      )}
    </section>
  );
}
