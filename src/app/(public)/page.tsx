import { Copy } from "@/components/ui/locale";
import Link from "next/link";
import { EventArt } from "@/components/ui/event-art";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { championships } from "@/lib/championships";
import { formatRupiah } from "@/lib/taekwondo";

const steps = [
  ["Buat akun", "Lengkapi identitas kontingen dan gunakan email manajer tim."],
  [
    "Pilih kejuaraan",
    "Pilih event yang membuka pendaftaran dan selesaikan tagihan registrasi.",
  ],
  [
    "Tunggu verifikasi",
    "Pantau status verifikasi panitia hingga akun kontingen aktif.",
  ],
  [
    "Daftarkan tim",
    "Tambahkan atlet, coach, dan official, lalu unggah berkas tim.",
  ],
];
const questions = [
  [
    "Siapa yang perlu membuat akun?",
    "Manajer kontingen membuat akun untuk mendaftarkan dan mengelola data atlet, coach, dan official.",
  ],
  [
    "Berkas apa yang perlu disiapkan?",
    "Siapkan pas foto, akta lahir atau KK, dan sertifikat sabuk atlet. Cek ketentuan tiap event sebelum mengunggah.",
  ],
  [
    "Di mana saya bisa melihat jadwal tim?",
    "Setelah masuk, buka menu Pertandingan untuk melihat jadwal timbang badan, urutan partai, dan arena tim.",
  ],
];

export default async function HomePage() {
  const events = await championships();
  const register = (
    <Link href="/register" className="cta light">
      <Copy id="Buat Akun Kontingen" en="Create a Team Account" /> <ArrowUpRight size={18} aria-hidden="true" />
    </Link>
  );
  return (
    <>
      <section className="public-hero">
        <div className="wrap grid items-center gap-6 lg:grid-cols-2">
          <div>
            <p className="eyebrow"><Copy id="Platform Manajemen Kejuaraan Taekwondo" en="Taekwondo Event Management" /></p>
            <h1>
              <Copy id="Dari persiapan" en="From preparation" />
              <br />
              <Copy id="ke" en="to the" /> <span className="text-[#a6ceff]"><Copy id="arena." en="arena." /></span>
            </h1>
            <p>
              <Copy id="Daftarkan atlet, lengkapi berkas, dan pantau jadwal pertandingan kontingen Anda dalam satu portal."
                en="Register athletes, submit documents, and track your team's matches in one place." />
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {register}
              <Link className="cta outline-link" href="/login">
                <Copy id="Masuk" en="Sign in" />
              </Link>
              <a className="cta outline-link" href="#kejuaraan">
                <Copy id="Lihat Kejuaraan" en="Browse Events" />
              </a>
            </div>
          </div>
          <figure className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-white/15">
            <Image
              src="/joonbi/HeroPhotograph.png"
              alt="Atlet taekwondo bersiap di arena"
              fill
              unoptimized
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            <figcaption className="absolute bottom-3 left-3 rounded bg-[var(--color-accent)] px-2.5 py-1 text-xs font-semibold tracking-wider text-white">
              KYORUGI & POOMSAE
            </figcaption>
          </figure>
        </div>
      </section>
      <section id="kejuaraan" className="wrap block-section">
        <h2><Copy id="Kejuaraan" en="Events" /></h2>
        <p><Copy id="Jadwal dan lokasi kejuaraan taekwondo." en="Dates and venues for taekwondo events." /></p>
        <div className="mt-7 grid gap-4 lg:grid-cols-2">
          {events.map((e) => (
            <article key={e.id} className="event-preview">
              <EventArt date={e.date} />
              <div className="grid content-center gap-2">
                <small className="font-semibold uppercase tracking-widest text-[#315fa5]">
                  {e.location.split(",").at(-1)}
                </small>
                <h3>{e.name}</h3>
                <p className="flex items-center gap-2">
                  <img
                    src="/joonbi/FiFiMapPin.svg"
                    alt=""
                    width={16}
                    height={16}
                    className="size-4 shrink-0"
                  />
                  <span>{e.location}</span>
                </p>
                <p className="flex items-center gap-2">
                  <img
                    src="/joonbi/GrGrFormCalendar.svg"
                    alt=""
                    width={16}
                    height={16}
                    className="size-4 shrink-0"
                  />
                  <span className="tabular-nums">{e.date}</span>
                </p>
                <details>
                  <summary className="cta cursor-pointer list-none">
                    <Copy id="Lihat Detail" en="View Details" />
                  </summary>
                  <p className="my-2 tabular-nums">
                    Registrasi kontingen · {formatRupiah(e.fee)}
                  </p>
                  {e.open && (
                    <Link
                      className="font-semibold text-blue-800"
                      href={`/register?event=${e.id}`}
                    >
                      <Copy id="Daftar Event Ini" en="Register for This Event" />
                    </Link>
                  )}
                </details>
                <Link
                  className="text-sm font-semibold"
                  href={`/jadwal?event=${e.id}`}
                >
                  <Copy id="Urutan Pertandingan ›" en="Match Schedule ›" />
                </Link>
              </div>
            </article>
          ))}
          {!events.length && <p><Copy id="Belum ada kejuaraan terjadwal." en="No events scheduled yet." /></p>}
        </div>
      </section>
      <section id="panduan" className="bg-[var(--color-canvas)] block-section">
        <div className="wrap">
          <h2><Copy id="Cara mendaftarkan kontingen" en="How to register your team" /></h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([title, desc], i) => (
              <li
                className="grid grid-cols-[auto_1fr] gap-x-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:block"
                key={title}
              >
                <b className="row-span-2 inline-flex size-9 items-center justify-center rounded-md bg-[var(--color-canvas)] border border-[var(--color-border)] text-sm font-semibold tabular-nums text-[var(--color-accent)]">
                  0{i + 1}
                </b>
                <h3 className="sm:my-3">{title}</h3>
                <p>{desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section id="faq" className="wrap block-section">
        <div className="grid gap-6 lg:grid-cols-[35%_1fr]">
          <div>
            <h2><Copy id="Pertanyaan umum" en="Frequently asked questions" /></h2>
          </div>
          <dl className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
            {questions.map(([q, a]) => (
              <div key={q} className="py-4">
                <dt className="mb-1.5 font-semibold text-[var(--color-ink)]">{q}</dt>
                <dd>{a}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="public-hero mt-12 flex flex-wrap items-center justify-between gap-4 rounded-lg p-6 lg:p-8">
          <div>
            <h2><Copy id="Siap mendaftarkan tim?" en="Ready to register your team?" /></h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {register}
            <Link className="cta outline-link" href="/login">
              <Copy id="Masuk" en="Sign in" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
