"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Bold,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Plus,
  Printer,
  Scissors,
  Stamp,
  Table as TableIcon,
  Underline,
  Upload,
} from "lucide-react";
import {
  AddTemplateCard,
  Button,
  Card,
  InfoBanner,
  PageHeader,
  SegmentedTabs,
  TemplateGalleryCard,
} from "@/components/ui";

type SuratTemplate = {
  id: string;
  title: string;
  desc: string;
  scope: "PESERTA" | "KONTINGEN";
  status: "Set" | "Draft";
  tags: string[];
  headerOrg: string;
  headerSub: string;
  headerAddr: string;
  showHeader: boolean;
  repeatHeader: boolean;
  showFooter: boolean;
  repeatFooter: boolean;
  footerText: string;
  nomor: string;
  sifat: string;
  perihal: string;
  tujuan: string;
  bodyText: string;
  tableRepeat: boolean;
  tableHeaders: string[];
  tableRow: string[];
  signerRole: string;
  signerName: string;
  tembusan: string;
};

const INITIAL_TEMPLATES: SuratTemplate[] = [
  {
    id: "surat-pernyataan",
    title: "Surat Pernyataan Atlet",
    desc: "Formulir pernyataan peserta lengkap dengan tabel biodata, pas foto 3×4, dan tanda tangan wali.",
    scope: "PESERTA",
    status: "Draft",
    tags: ["Per Peserta", "6 Variabel"],
    headerOrg: "TAEKWONDO INDONESIA",
    headerSub: "PENGURUS PROVINSI JAWA TIMUR",
    headerAddr: "Komplek Politeknik Penerbangan Surabaya · pengprovtijatim2024@gmail.com",
    showHeader: true,
    repeatHeader: true,
    showFooter: true,
    repeatFooter: true,
    footerText: "Sekretariat Pengprov TI Jawa Timur",
    nomor: "{{no_surat}}",
    sifat: "Penting",
    perihal: "Surat Pernyataan Atlet",
    tujuan: "Kepada Yth. Panitia Pelaksana di TEMPAT",
    bodyText:
      "Saya yang bertanda tangan di bawah ini menyatakan bersedia mematuhi seluruh peraturan {{nama_event}} tanggal {{tanggal_event}} serta menjunjung tinggi sportivitas.",
    tableRepeat: false,
    tableHeaders: ["NO", "NAMA LENGKAP", "NIM / NIS", "KELAS / KETERANGAN"],
    tableRow: ["1", "{{nama_atlet}}", "{{nim_nis}}", "{{kelas}}"],
    signerRole: "A.n. KETUA UMUM PENGPROV TI JATIM",
    signerName: "Hendra Prastiyawan",
    tembusan: "1. Ketua Umum Pengprov TI Jatim\n2. Pertinggal",
  },
  {
    id: "surat-dispensasi",
    title: "Surat Permohonan Dispensasi",
    desc: "Surat dinas resmi dengan kop instansi, nomor surat, tabel daftar peserta multi-halaman, dan stempel PNG.",
    scope: "KONTINGEN",
    status: "Set",
    tags: ["Per Kontingen", "Multi-Halaman"],
    headerOrg: "TAEKWONDO INDONESIA",
    headerSub: "PENGURUS PROVINSI JAWA TIMUR",
    headerAddr: "Komplek Politeknik Penerbangan Surabaya · pengprovtijatim2024@gmail.com",
    showHeader: true,
    repeatHeader: true,
    showFooter: true,
    repeatFooter: true,
    footerText: "Sekretariat Pengprov TI Jawa Timur",
    nomor: "250/03/TI-JTM/XI/2026",
    sifat: "Penting",
    perihal: "Permohonan Dispensasi",
    tujuan: "Kepada Yth. {{instansi}} di TEMPAT",
    bodyText:
      "Salam Olahraga,\nSehubungan dengan pelaksanaan {{nama_event}} tanggal {{tanggal_event}}, kami memohon izin/dispensasi kepada nama-nama berikut:",
    tableRepeat: true,
    tableHeaders: ["NO", "NAMA LENGKAP", "NIM / NIS", "KELAS / KETERANGAN"],
    tableRow: ["1", "{{nama_atlet}}", "{{nim_nis}}", "{{kelas}}"],
    signerRole: "A.n. KETUA UMUM PENGPROV TI JATIM",
    signerName: "Hendra Prastiyawan",
    tembusan: "1. Ketua Umum Pengprov TI Jatim\n2. Kabid II Pengprov TI Jatim\n3. Pertinggal",
  },
  {
    id: "surat-tugas",
    title: "Surat Tugas Pendamping",
    desc: "Surat tugas resmi untuk coach & official yang mendampingi atlet selama kejuaraan.",
    scope: "PESERTA",
    status: "Set",
    tags: ["Per Peserta", "4 Variabel"],
    headerOrg: "TAEKWONDO INDONESIA",
    headerSub: "PENGURUS PROVINSI JAWA TIMUR",
    headerAddr: "Komplek Politeknik Penerbangan Surabaya · pengprovtijatim2024@gmail.com",
    showHeader: true,
    repeatHeader: false,
    showFooter: true,
    repeatFooter: true,
    footerText: "Sekretariat Pengprov TI Jawa Timur",
    nomor: "{{no_surat}}",
    sifat: "Biasa",
    perihal: "Surat Tugas Pendamping",
    tujuan: "Kepada Yth. {{kontingen}} di TEMPAT",
    bodyText:
      "Dengan ini menugaskan pelatih dan official yang tercantum di bawah ini untuk mendampingi kontingen pada {{nama_event}}.",
    tableRepeat: false,
    tableHeaders: ["NO", "NAMA", "JABATAN", "KONTINGEN"],
    tableRow: ["1", "{{nama_atlet}}", "Coach / Official", "{{kontingen}}"],
    signerRole: "A.n. KETUA UMUM PENGPROV TI JATIM",
    signerName: "Hendra Prastiyawan",
    tembusan: "1. Arsip Panitia",
  },
];

const SAMPLE_VALUES: Record<string, string> = {
  "{{nama_atlet}}": "Muhammad Davin Nauffa Ladhi",
  "{{nim_nis}}": "235150407111054",
  "{{instansi}}": "Universitas Brawijaya",
  "{{kelas}}": "Kyorugi Prestasi · Senior M-63",
  "{{nama_event}}": "Kejurprov TI Jawa Timur 2026",
  "{{tanggal_event}}": "15–17 Mei 2026",
  "{{kontingen}}": "TKD Putra Surabaya",
  "{{no_surat}}": "250/03/TI-JTM/V/2026",
  "{{tanggal_surat}}": "14 Mei 2026",
};

function interpolate(text: string, preview: boolean) {
  if (!preview) return text;
  let out = text;
  for (const [k, v] of Object.entries(SAMPLE_VALUES)) {
    out = out.replaceAll(k, v);
  }
  return out;
}

export function SuratWorkspace({ eventName }: { eventName: string }) {
  const [templates, setTemplates] = useState<SuratTemplate[]>(INITIAL_TEMPLATES);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  const active = templates.find((t) => t.id === activeId) ?? null;

  const updateActive = (patch: Partial<SuratTemplate>) => {
    if (!active) return;
    setTemplates((prev) =>
      prev.map((t) => (t.id === active.id ? { ...t, ...patch } : t)),
    );
  };

  const duplicateTemplate = (tpl: SuratTemplate) => {
    const copy: SuratTemplate = {
      ...tpl,
      id: `${tpl.id}-${Date.now()}`,
      title: `${tpl.title} (Salinan)`,
      status: "Draft",
    };
    setTemplates((prev) => [...prev, copy]);
  };

  const createBlankTemplate = () => {
    const blank: SuratTemplate = {
      ...INITIAL_TEMPLATES[0],
      id: `surat-${Date.now()}`,
      title: "Template Surat Baru",
      status: "Draft",
      tags: ["Per Peserta", "Baru"],
    };
    setTemplates((prev) => [...prev, blank]);
    setActiveId(blank.id);
  };

  const insertVariable = (token: string) => {
    if (!active) return;
    updateActive({ bodyText: `${active.bodyText} ${token}` });
  };

  const addTableCol = () => {
    if (!active) return;
    updateActive({
      tableHeaders: [...active.tableHeaders, `KOLOM ${active.tableHeaders.length + 1}`],
      tableRow: [...active.tableRow, "{{kontingen}}"],
    });
  };

  // =========================================================================
  // VIEW 1: Surat · 02 Template Event (Responsive 2x2 Desktop/Tablet, 1-col Mobile)
  // =========================================================================
  if (!active) {
    return (
      <div className="space-y-5">
        <PageHeader
          overline="DATA EVENT · PENGATURAN SURAT"
          title={eventName}
          description="Kelola template surat yang berlaku khusus untuk event ini."
          actions={
            <Button onClick={createBlankTemplate} className="w-full sm:w-auto">
              <Plus className="w-4 h-4" /> Tambah Template
            </Button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <TemplateGalleryCard
              key={tpl.id}
              title={tpl.title}
              description={tpl.desc}
              status={tpl.status}
              tags={tpl.tags}
              thumbnail={
                <div className="w-28 h-36 bg-white rounded-md border border-[#d9e2ec] shadow-sm p-2.5 flex flex-col items-center justify-center gap-1.5 text-center">
                  <span className="px-2 py-0.5 rounded bg-[#20324a] text-white text-[8px] font-bold">
                    TI JATIM
                  </span>
                  <p className="text-[9px] font-bold text-[#333333] leading-tight line-clamp-2">
                    {tpl.title}
                  </p>
                  <div className="w-16 h-1 rounded bg-slate-200" />
                  <div className="w-12 h-1 rounded bg-slate-200" />
                </div>
              }
              onEdit={() => setActiveId(tpl.id)}
              onDuplicate={() => duplicateTemplate(tpl)}
            />
          ))}

          <AddTemplateCard
            description="Salinan bisa diubah khusus untuk event ini tanpa mengubah template aslinya."
            onClick={createBlankTemplate}
          />
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: Word / Notion-Style Direct A4 Canvas Editor
  // =========================================================================
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => setActiveId(null)}
            className="mt-1 w-9 h-9 rounded-lg bg-white border border-[#e0e0e0] hover:bg-slate-50 flex items-center justify-center text-[#20324a] shrink-0"
            aria-label="Kembali ke daftar template"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#333333]">
              Editor Template Surat
            </h1>
            <p className="text-xs sm:text-sm text-[#616c60]">
              Ketik langsung di atas kertas A4 seperti Word / Notion, atau
              sisipkan tabel & variabel dari panel kanan.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              setSavedNotice("Fitur impor .docx siap dihubungkan ke parser template.")
            }
          >
            <Upload className="w-3.5 h-3.5" /> Impor Word (.docx)
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              updateActive({ status: "Draft" });
              setSavedNotice("Template disimpan sebagai Draft.");
            }}
          >
            Simpan Draft
          </Button>
          <Button
            size="sm"
            onClick={() => {
              updateActive({ status: "Set" });
              setSavedNotice("Template ditandai Siap Digunakan.");
            }}
          >
            Tandai Siap Digunakan
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between">
          <span>{savedNotice}</span>
          <button
            type="button"
            onClick={() => setSavedNotice("")}
            className="text-emerald-700 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Word / Notion Single Formatting & Insert Toolbar */}
      <div className="bg-white rounded-xl border border-[#e0e0e0] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { icon: Bold, label: "Bold" },
            { icon: Italic, label: "Italic" },
            { icon: Underline, label: "Underline" },
            { icon: ListOrdered, label: "1. List" },
            { icon: List, label: "Poin" },
          ].map(({ icon: Icon, label }) => (
            <button
              key={label}
              type="button"
              title={label}
              className="px-2.5 py-1.5 rounded-lg border border-[#e0e0e0] hover:bg-slate-50 text-xs text-slate-700 inline-flex items-center gap-1"
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
          <span className="h-5 w-px bg-slate-200 mx-1" />
          <button
            type="button"
            onClick={addTableCol}
            className="px-2.5 py-1.5 rounded-lg border border-[#e0e0e0] hover:bg-slate-50 text-xs font-medium text-[#20324a] inline-flex items-center gap-1"
          >
            <TableIcon className="w-3.5 h-3.5" /> + Kolom Tabel
          </button>
          <button
            type="button"
            onClick={() => insertVariable("{{pas_foto}}")}
            className="px-2.5 py-1.5 rounded-lg border border-[#e0e0e0] hover:bg-slate-50 text-xs font-medium text-[#20324a] inline-flex items-center gap-1"
          >
            <ImageIcon className="w-3.5 h-3.5" /> + Gambar
          </button>
          <button
            type="button"
            onClick={() => insertVariable("\n[STEMPEL + TTD]")}
            className="px-2.5 py-1.5 rounded-lg border border-[#e0e0e0] hover:bg-slate-50 text-xs font-medium text-[#20324a] inline-flex items-center gap-1"
          >
            <Stamp className="w-3.5 h-3.5" /> + TTD
          </button>
          <button
            type="button"
            onClick={() => insertVariable("\n--- HALAMAN BARU ---\n")}
            className="px-2.5 py-1.5 rounded-lg border border-[#e0e0e0] hover:bg-slate-50 text-xs font-medium text-[#20324a] inline-flex items-center gap-1"
          >
            <Scissors className="w-3.5 h-3.5" /> + Page Break
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewMode(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              !previewMode
                ? "bg-[#20324a] text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Mode Edit
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              previewMode
                ? "bg-[#20324a] text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Preview Data Asli
          </button>
        </div>
      </div>

      {/* Main Workspace: Direct Editable A4 Paper + Slim Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_296px] gap-4 items-start">
        {/* Direct Editable A4 Desk */}
        <div className="rounded-2xl bg-[#edf1f5] p-3 sm:p-6 overflow-x-auto flex justify-center">
          <div className="w-full max-w-[680px] min-h-[760px] bg-white rounded-md shadow-md border border-slate-200 p-5 sm:p-9 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              {/* Zone A: Clickable Dashed Header */}
              {active.showHeader && (
                <div className="rounded-lg border border-dashed border-blue-300 bg-blue-50/30 p-3 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#20324a] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    TI
                  </div>
                  <div className="flex-1 text-center space-y-0.5 min-w-0">
                    <input
                      value={active.headerOrg}
                      readOnly={previewMode}
                      onChange={(e) => updateActive({ headerOrg: e.target.value })}
                      className="w-full text-center text-sm font-bold text-[#20324a] bg-transparent focus:outline-none"
                    />
                    <input
                      value={active.headerSub}
                      readOnly={previewMode}
                      onChange={(e) => updateActive({ headerSub: e.target.value })}
                      className="w-full text-center text-xs font-bold text-slate-700 bg-transparent focus:outline-none"
                    />
                    <input
                      value={active.headerAddr}
                      readOnly={previewMode}
                      onChange={(e) => updateActive({ headerAddr: e.target.value })}
                      className="w-full text-center text-[10px] text-slate-500 bg-transparent focus:outline-none"
                    />
                  </div>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold">
                    HEADER
                  </span>
                </div>
              )}

              {/* Metadata Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-800">
                <div className="space-y-1">
                  <div>
                    <span className="font-semibold">Nomor:</span>{" "}
                    {interpolate(active.nomor, previewMode)}
                  </div>
                  <div>
                    <span className="font-semibold">Sifat:</span> {active.sifat}
                  </div>
                  <div>
                    <span className="font-semibold">Perihal:</span> {active.perihal}
                  </div>
                </div>
                <div className="sm:text-right space-y-1">
                  <div>Surabaya, {interpolate("{{tanggal_surat}}", previewMode)}</div>
                  <div>{interpolate(active.tujuan, previewMode)}</div>
                </div>
              </div>

              {/* Direct Editable Body */}
              {previewMode ? (
                <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                  {interpolate(active.bodyText, true)}
                </p>
              ) : (
                <textarea
                  value={active.bodyText}
                  onChange={(e) => updateActive({ bodyText: e.target.value })}
                  rows={4}
                  className="w-full text-xs text-slate-800 leading-relaxed rounded-lg border border-transparent hover:border-slate-200 focus:border-blue-400 focus:outline-none p-2 -mx-2 bg-transparent resize-y"
                />
              )}

              {/* Inline Editable Table RIGHT ON THE PAPER */}
              <div className="space-y-1.5">
                {!previewMode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-blue-700">
                      ⋮⋮ Tabel Data (Klik sel untuk mengedit langsung)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={addTableCol}
                        className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100"
                      >
                        + Kolom
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActive({ tableRepeat: !active.tableRepeat })
                        }
                        className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100"
                      >
                        {active.tableRepeat
                          ? "Ulangi per Peserta ✓"
                          : "Tabel Statis"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto border border-blue-400/70 rounded">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100">
                        {active.tableHeaders.map((h, i) => (
                          <th
                            key={i}
                            className="border border-slate-300 px-2.5 py-1.5 text-left font-bold text-slate-800"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {active.tableRow.map((cell, i) => (
                          <td
                            key={i}
                            className="border border-slate-300 px-2.5 py-1.5 text-slate-700"
                          >
                            {!previewMode && cell.startsWith("{{") ? (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-[11px]">
                                {cell}
                              </span>
                            ) : (
                              interpolate(cell, previewMode)
                            )}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Signature & Tembusan */}
              <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end text-xs">
                <div className="text-[11px] text-slate-500 whitespace-pre-line">
                  <p className="font-semibold text-slate-700 mb-0.5">
                    Tembusan Yth.:
                  </p>
                  {active.tembusan}
                </div>
                <div className="text-center space-y-2">
                  <p className="font-semibold text-slate-800 text-[11px]">
                    {active.signerRole}
                  </p>
                  <div className="inline-block px-3 py-1 rounded-full border border-red-600 text-red-700 text-[10px] font-bold">
                    STEMPEL + TTD PNG
                  </div>
                  <p className="font-bold text-slate-900">{active.signerName}</p>
                </div>
              </div>
            </div>

            {/* Zone D: Clickable Dashed Footer */}
            {active.showFooter && (
              <div className="rounded-lg border border-dashed border-blue-300 bg-blue-50/30 px-3 py-2 flex items-center justify-between text-[11px] text-slate-600">
                <input
                  value={active.footerText}
                  readOnly={previewMode}
                  onChange={(e) => updateActive({ footerText: e.target.value })}
                  className="bg-transparent focus:outline-none flex-1"
                />
                <span className="font-semibold text-[#20324a] shrink-0">
                  Hal 1 / 1
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Slim Right Inspector Sidebar */}
        <Card padding="sm" className="w-full space-y-4">
          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#20324a]">
              Pengaturan Halaman
            </h2>
            <SegmentedTabs
              size="sm"
              className="w-full grid grid-cols-2"
              value={active.scope}
              onChange={(sc) => updateActive({ scope: sc })}
              items={[
                { value: "PESERTA", label: "Per Peserta" },
                { value: "KONTINGEN", label: "Per Kontingen" },
              ]}
            />

            <div className="space-y-2 pt-1 text-xs">
              {[
                { key: "showHeader", label: "Tampilkan Header (Kop)" },
                { key: "repeatHeader", label: "Ulangi Header tiap halaman" },
                { key: "showFooter", label: "Tampilkan Footer" },
                { key: "repeatFooter", label: "Ulangi Footer tiap halaman" },
              ].map(({ key, label }) => {
                const k = key as keyof SuratTemplate;
                const val = Boolean(active[k]);
                return (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-slate-700 font-medium">{label}</span>
                    <input
                      type="checkbox"
                      checked={val}
                      onChange={(e) => updateActive({ [k]: e.target.checked })}
                      className="w-4 h-4 accent-[#20324a]"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-200" />

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-[#20324a]">
              Variabel Dinamis (Klik sisipkan)
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(SAMPLE_VALUES).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => insertVariable(v)}
                  className="px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold transition"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-slate-200" />

          <InfoBanner
            tone="success"
            icon={<CheckCircle2 className="w-4 h-4 text-emerald-700" />}
            title="Semua Variabel Valid"
          >
            <p className="text-[11px] text-emerald-700">
              Terhubung ke database peserta & kontingen event aktif.
            </p>
          </InfoBanner>

          <Button fullWidth size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4" /> Test Cetak / PDF
          </Button>
        </Card>
      </div>
    </div>
  );
}
