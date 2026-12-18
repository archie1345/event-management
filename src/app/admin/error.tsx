"use client";
export default function ErrorPanel({ reset }: { reset: () => void }) {
  return (
    <section className="panel space-y-4" role="alert">
      <h1>Permintaan belum selesai</h1>
      <p>Periksa status kunci dan data terbaru sebelum mencoba lagi.</p>
      <button className="primary" onClick={reset}>
        Muat ulang
      </button>
    </section>
  );
}
