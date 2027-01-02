"use client";
export default function ErrorPanel({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const safeMsg =
    error?.message &&
    !error.message.startsWith("Failed query") &&
    !error.message.includes("select ")
      ? error.message
      : null;
  return (
    <section className="panel space-y-4" role="alert">
      <div className="space-y-1">
        <p className="overline">GANGGUAN PERMINTAAN</p>
        <h1>Tindakan belum dapat diselesaikan</h1>
      </div>
      <div className="alert-error">
        {safeMsg ||
          "Permintaan gagal diproses. Muat ulang halaman untuk mencoba lagi."}
      </div>
      <div className="row-actions">
        <button type="button" className="primary" onClick={reset}>
          Muat Ulang
        </button>
      </div>
    </section>
  );
}
