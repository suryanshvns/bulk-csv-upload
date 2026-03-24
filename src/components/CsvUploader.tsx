"use client";

import { useCallback, useState } from "react";

type UploadFileResult = {
  filename: string;
  headers: string[];
  rowCount: number;
  preview: Record<string, string>[];
  parseErrors?: string[];
};

type UploadResponse = {
  totalRows: number;
  fileCount: number;
  files: UploadFileResult[];
};

type InputMode = "files" | "paste";

export function CsvUploader() {
  const [mode, setMode] = useState<InputMode>("files");
  const [pending, setPending] = useState<File[]>([]);
  const [pasteText, setPasteText] = useState("");
  const [pasteLabel, setPasteLabel] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResponse | null>(null);

  const addFiles = useCallback((list: FileList | File[]) => {
    const incoming = Array.from(list);
    const csvOnly = incoming.filter((f) =>
      f.name.toLowerCase().endsWith(".csv"),
    );
    const skipped = incoming.filter(
      (f) => !f.name.toLowerCase().endsWith(".csv"),
    );
    if (skipped.length > 0) {
      setError(`Skipped non-CSV: ${skipped.map((f) => f.name).join(", ")}`);
    } else {
      setError(null);
    }
    setPending((prev) => [...prev, ...csvOnly]);
    setResult(null);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
    },
    [addFiles],
  );

  const uploadFiles = async () => {
    if (pending.length === 0) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const body = new FormData();
      pending.forEach((file) => body.append("files", file));
      const res = await fetch("/api/csv", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Upload failed");
        return;
      }
      setResult(data as UploadResponse);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  const parsePasted = async () => {
    const csv = pasteText.trim();
    if (!csv) {
      setError("Paste some CSV text first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csv: pasteText,
          ...(pasteLabel.trim() ? { label: pasteLabel.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Parse failed");
        return;
      }
      setResult(data as UploadResponse);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  const clearFiles = () => {
    setPending([]);
    setResult(null);
    setError(null);
  };

  const clearPaste = () => {
    setPasteText("");
    setPasteLabel("");
    setResult(null);
    setError(null);
  };

  const switchMode = (next: InputMode) => {
    setMode(next);
    setError(null);
    setResult(null);
  };

  return (
    <div className="flex w-full max-w-4xl flex-col gap-8">
      <div
        role="tablist"
        aria-label="CSV input method"
        className="flex gap-1 rounded-xl border border-zinc-200 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900/50"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "files"}
          onClick={() => switchMode("files")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition ${
            mode === "files"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          Upload files
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "paste"}
          onClick={() => switchMode("paste")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition ${
            mode === "paste"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          Paste CSV
        </button>
      </div>

      {mode === "files" ? (
        <>
          <div
            role="button"
            tabIndex={0}
            onDragEnter={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={() => setDragActive(false)}
            onDrop={onDrop}
            className={`rounded-2xl border-2 border-dashed px-8 py-14 text-center transition-colors ${
              dragActive
                ? "border-zinc-900 bg-zinc-100 dark:border-zinc-100 dark:bg-zinc-900/40"
                : "border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/30"
            }`}
          >
            <p className="text-lg font-medium text-zinc-900 dark:text-zinc-100">
              Drop CSV files here
            </p>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              or choose files — multiple files supported
            </p>
            <label className="mt-6 inline-flex cursor-pointer items-center justify-center rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white">
              Browse
              <input
                type="file"
                accept=".csv,text/csv"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {pending.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {pending.length}
                  </span>{" "}
                  file{pending.length === 1 ? "" : "s"} selected
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={clearFiles}
                    className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-900"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={uploadFiles}
                    className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {loading ? "Uploading…" : "Upload & parse"}
                  </button>
                </div>
              </div>
              <ul className="mt-4 max-h-40 space-y-1 overflow-y-auto font-mono text-xs text-zinc-600 dark:text-zinc-400">
                {pending.map((f) => (
                  <li key={`${f.name}-${f.size}-${f.lastModified}`}>
                    {f.name}{" "}
                    <span className="text-zinc-400">
                      ({(f.size / 1024).toFixed(1)} KB)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Optional label (shown as filename)
            <input
              type="text"
              value={pasteLabel}
              onChange={(e) => setPasteLabel(e.target.value)}
              placeholder="e.g. quarterly-export"
              className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          <label className="mt-4 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Paste CSV (first row = column headers)
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              spellCheck={false}
              placeholder={`id,name,email\n1,Alice,alice@example.com\n2,Bob,bob@example.com`}
              rows={12}
              className="mt-1.5 w-full resize-y rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-sm text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={parsePasted}
              className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? "Parsing…" : "Parse pasted CSV"}
            </button>
            <button
              type="button"
              onClick={clearPaste}
              className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-6 py-4 dark:border-emerald-900 dark:bg-emerald-950/30">
            <p className="text-sm text-emerald-900 dark:text-emerald-100">
              Parsed{" "}
              <strong>{result.totalRows.toLocaleString()}</strong> data rows across{" "}
              <strong>{result.fileCount}</strong> file
              {result.fileCount === 1 ? "" : "s"}.
            </p>
          </div>

          {result.files.map((f) => (
            <section
              key={f.filename}
              className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
            >
              <header className="border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
                <h2 className="font-medium text-zinc-900 dark:text-zinc-100">
                  {f.filename}
                </h2>
                <p className="text-sm text-zinc-500">
                  {f.rowCount.toLocaleString()} rows
                  {f.headers.length > 0
                    ? ` · ${f.headers.length} columns`
                    : ""}
                </p>
                {f.parseErrors && f.parseErrors.length > 0 && (
                  <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                    {f.parseErrors.join("; ")}
                  </p>
                )}
              </header>
              {f.preview.length > 0 && f.headers.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[36rem] text-left text-sm">
                    <thead className="bg-zinc-50 font-medium text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                      <tr>
                        {f.headers.map((h) => (
                          <th
                            key={h}
                            className="whitespace-nowrap px-3 py-2 font-mono text-xs"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {f.preview.map((row, i) => (
                        <tr key={i} className="text-zinc-800 dark:text-zinc-200">
                          {f.headers.map((h) => (
                            <td
                              key={h}
                              className="max-w-[12rem] truncate px-3 py-2 font-mono text-xs"
                              title={row[h] ?? ""}
                            >
                              {row[h] ?? ""}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {f.rowCount > f.preview.length && (
                    <p className="border-t border-zinc-100 px-4 py-2 text-xs text-zinc-500 dark:border-zinc-800">
                      Showing first {f.preview.length} rows
                    </p>
                  )}
                </div>
              )}
              {f.rowCount === 0 && (!f.parseErrors || f.parseErrors.length === 0) && (
                <p className="px-4 py-6 text-sm text-zinc-500">No data rows found.</p>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
