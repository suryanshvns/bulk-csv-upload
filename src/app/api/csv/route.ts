import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";

export const runtime = "nodejs";

const MAX_PASTE_CHARS = 2_000_000;

type ParsedFile = {
  filename: string;
  headers: string[];
  rowCount: number;
  preview: Record<string, string>[];
  parseErrors?: string[];
};

function normalizeRows(data: Record<string, unknown>[]): Record<string, string>[] {
  return data
    .map((row) => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        out[k] = v == null ? "" : String(v);
      }
      return out;
    })
    .filter((row) => Object.values(row).some((v) => v.trim() !== ""));
}

function parseCsvText(text: string, filename: string): ParsedFile {
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  const headers =
    parsed.meta.fields
      ?.map((f) => (f ?? "").trim())
      .filter((f) => f.length > 0) ?? [];

  const rows = normalizeRows((parsed.data ?? []) as Record<string, unknown>[]);
  const preview = rows.slice(0, 8);

  const parseErrors =
    parsed.errors.length > 0 ? parsed.errors.map((e) => e.message) : undefined;

  return {
    filename,
    headers,
    rowCount: rows.length,
    preview,
    parseErrors,
  };
}

async function handleMultipart(request: NextRequest): Promise<NextResponse> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Could not read form data" }, { status: 400 });
  }

  const files = formData.getAll("files").filter((v): v is File => v instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }

  const results: ParsedFile[] = [];
  let totalRows = 0;

  for (const file of files) {
    const name = file.name || "upload.csv";
    if (!name.toLowerCase().endsWith(".csv")) {
      results.push({
        filename: name,
        headers: [],
        rowCount: 0,
        preview: [],
        parseErrors: ["Only .csv files are accepted"],
      });
      continue;
    }

    const text = await file.text();
    const parsed = parseCsvText(text, name);
    results.push(parsed);
    totalRows += parsed.rowCount;
  }

  return NextResponse.json({ totalRows, fileCount: results.length, files: results });
}

async function handlePastedJson(request: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Expected JSON object with 'csv' string" }, { status: 400 });
  }

  const rec = body as Record<string, unknown>;
  const csv = rec.csv;
  if (typeof csv !== "string") {
    return NextResponse.json({ error: "Field 'csv' must be a string" }, { status: 400 });
  }
  if (!csv.trim()) {
    return NextResponse.json({ error: "Field 'csv' is empty" }, { status: 400 });
  }
  if (csv.length > MAX_PASTE_CHARS) {
    return NextResponse.json(
      { error: `Pasted CSV too large (max ${MAX_PASTE_CHARS.toLocaleString()} characters)` },
      { status: 413 },
    );
  }

  let label = "pasted";
  if (typeof rec.label === "string" && rec.label.trim()) {
    label = rec.label.trim().replace(/[/\\]/g, "-");
  }
  const filename = label.toLowerCase().endsWith(".csv") ? label : `${label}.csv`;

  const parsed = parseCsvText(csv, filename);
  return NextResponse.json({
    totalRows: parsed.rowCount,
    fileCount: 1,
    files: [parsed],
  });
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return handlePastedJson(request);
  }

  if (contentType.includes("multipart/form-data")) {
    return handleMultipart(request);
  }

  return NextResponse.json(
    {
      error:
        "Use multipart/form-data (field 'files') or application/json ({ \"csv\": \"...\", \"label\": optional })",
    },
    { status: 400 },
  );
}
