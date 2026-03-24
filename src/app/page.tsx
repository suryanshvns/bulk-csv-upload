import { CsvUploader } from "@/components/CsvUploader";

export default function Home() {
  return (
    <div className="flex min-h-full flex-col bg-zinc-50 dark:bg-black">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-4 py-16 sm:px-6">
        <div className="mb-12 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Bulk CSV upload
          </h1>
          <p className="mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">
            Upload multiple CSV files, or paste CSV text from a spreadsheet. Data
            is parsed on the server with a header row; you get row counts and a
            short preview.
          </p>
        </div>
        <CsvUploader />
      </main>
    </div>
  );
}
