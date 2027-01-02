"use client";

import { useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Plus,
  Trash2,
} from "lucide-react";
import {
  AddTemplateCard,
  Button,
  PageHeader,
  TemplateGalleryCard,
} from "@/components/ui";

import { fillTemplateText, type CardTemplate, type TextLayer } from "@/lib/certificate-template";
import { saveCardTemplate } from "../actions";

const INITIAL_TEMPLATES: Omit<CardTemplate, "language" | "scopeType" | "scopeValue">[] = [
  {
    id: "id-atlet",
    title: "ID Card Atlet",
    desc: "Kartu identitas peserta dengan pas foto 3×4, nama, kontingen, dan kode kelas tanding.",
    type: "ID_CARD",
    role: "Atlet",
    status: "Draft",
    tags: ["86 × 124 mm", "Atlet"],
    widthMm: 86,
    heightMm: 124,
    usePicture: true,
    picLeft: 28,
    picTop: 24,
    picWidth: 30,
    picHeight: 36,
    layers: [
      { id: "l1", text: "{Nama}", fontSize: 18, leftMm: 43, topMm: 72, bold: true, italic: false, align: "center" },
      { id: "l2", text: "{Tim}", fontSize: 12, leftMm: 43, topMm: 86, bold: false, italic: false, align: "center" },
      { id: "l3", text: "{Kelas} · {ID}", fontSize: 11, leftMm: 43, topMm: 98, bold: false, italic: false, align: "center" },
    ],
  },
  {
    id: "id-coach",
    title: "ID Card Coach & Official",
    desc: "Kartu akses lapangan resmi untuk pelatih, asisten pelatih, dan manajer kontingen.",
    type: "ID_CARD",
    role: "Coach",
    status: "Set",
    tags: ["86 × 124 mm", "Coach/Official"],
    widthMm: 86,
    heightMm: 124,
    usePicture: true,
    picLeft: 28,
    picTop: 24,
    picWidth: 30,
    picHeight: 36,
    layers: [
      { id: "c1", text: "{Nama}", fontSize: 18, leftMm: 43, topMm: 72, bold: true, italic: false, align: "center" },
      { id: "c2", text: "{Tim}", fontSize: 12, leftMm: 43, topMm: 86, bold: false, italic: false, align: "center" },
    ],
  },
  {
    id: "piagam-pemenang",
    title: "Piagam Penghargaan Pemenang",
    desc: "Sertifikat juara 1, 2, dan 3 bersama dengan nama atlet, kelas, dan jumlah kemenangan.",
    type: "PIAGAM",
    role: "Atlet",
    status: "Set",
    tags: ["A4 Landscape", "Pemenang"],
    widthMm: 297,
    heightMm: 210,
    usePicture: false,
    picLeft: 20,
    picTop: 20,
    picWidth: 30,
    picHeight: 36,
    layers: [
      { id: "p1", text: "{Nama}", fontSize: 24, leftMm: 148, topMm: 95, bold: true, italic: false, align: "center" },
      { id: "p2", text: "Juara 1 · {Kelas}", fontSize: 14, leftMm: 148, topMm: 118, bold: true, italic: false, align: "center" },
      { id: "p3", text: "{Tim}", fontSize: 13, leftMm: 148, topMm: 134, bold: false, italic: false, align: "center" },
    ],
  },
];

const SAMPLE_MAP: Record<string, string> = {
  "{Nama}": "RAKA PRATAMA",
  "{ID}": "ATL-0142",
  "{Tim}": "TKD Putra Surabaya",
  "{Kelas}": "Kyorugi Cadet M-45",
};

export function PiagamWorkspace({ eventId, eventName, initialTemplates }: {
  eventId: string;
  eventName: string;
  initialTemplates: CardTemplate[];
}) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; left: number; top: number } | null>(null);
  async function save(template: CardTemplate) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await saveCardTemplate(eventId, template);
      if (!result.success) {
        setError(result.error ?? "Template belum dapat disimpan.");
        return;
      }
      setTemplates((previous) => previous.some(({ id }) => id === template.id)
        ? previous.map((item) => item.id === template.id ? template : item)
        : [...previous, template]);
      setNotice("Template disimpan.");
    } finally {
      setSaving(false);
    }
  }

  const active = templates.find((t) => t.id === activeId) ?? null;

  const updateActive = (patch: Partial<CardTemplate>) => {
    if (!active) return;
    setTemplates((prev) =>
      prev.map((t) => (t.id === active.id ? { ...t, ...patch } : t)),
    );
  };

  const updateLayer = (layerId: string, patch: Partial<TextLayer>) => {
    if (!active) return;
    updateActive({
      layers: active.layers.map((l) =>
        l.id === layerId ? { ...l, ...patch } : l,
      ),
    });
  };

  const addLayer = () => {
    if (!active) return;
    updateActive({
      layers: [
        ...active.layers,
        {
          id: `layer-${Date.now()}`,
          text: "{Nama}",
          fontSize: 12,
          leftMm: 43,
          topMm: 108,
          bold: false,
          italic: false,
          align: "center",
        },
      ],
    });
  };

  const removeLayer = (layerId: string) => {
    if (!active) return;
    updateActive({
      layers: active.layers.filter((l) => l.id !== layerId),
    });
  };

  // =========================================================================
  // VIEW 1: Piagam & ID Card · 02 Template Event
  // =========================================================================
  if (!active) {
    const createNewTemplate = () => {
      const created: CardTemplate = {
        ...INITIAL_TEMPLATES[0],
        id: crypto.randomUUID(),
        language: "id",
        scopeType: "DEFAULT",
        scopeValue: "",
        title: "Template Baru",
        status: "Draft",
      };
      setTemplates((prev) => [...prev, created]);
      setActiveId(created.id);
    };

    return (
      <div className="space-y-5">
        {error && <p role="alert" className="alert-error">{error}</p>}
        <PageHeader
          overline="DATA EVENT · PIAGAM & ID CARD"
          title="Template Piagam & ID Card"
          description={`Kelola template ID card dan piagam penghargaan untuk ${eventName}.`}
          actions={
            <Button onClick={createNewTemplate} className="w-full sm:w-auto">
              <Plus className="w-4 h-4" /> Tambah Template
            </Button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => {
            const isPiagam = tpl.type === "PIAGAM";
            return (
              <TemplateGalleryCard
                key={tpl.id}
                title={tpl.title}
                description={tpl.desc}
                status={tpl.status}
                tags={tpl.tags}
                thumbnail={
                  <div
                    className={`bg-white rounded-md shadow-sm p-2.5 flex flex-col items-center justify-center gap-1.5 text-center ${
                      isPiagam
                        ? "w-36 h-24 border-2 border-amber-500/70"
                        : "w-28 h-36 border border-[#d9e2ec]"
                    }`}
                  >
                    <span className="px-2 py-0.5 rounded bg-[#20324a] text-white text-[8px] font-bold">
                      {isPiagam ? "PIAGAM A4" : "ID CARD"}
                    </span>
                    {!isPiagam && (
                      <div className="w-7 h-8 rounded bg-blue-100" />
                    )}
                    <p className="text-[9px] font-bold text-[#333333] leading-tight line-clamp-2">
                      {tpl.title}
                    </p>
                    <div className="w-16 h-1 rounded bg-slate-200" />
                  </div>
                }
                onEdit={() => setActiveId(tpl.id)}
                onDuplicate={() => {
                  if (saving) return;
                  void save({
                    ...tpl,
                    id: crypto.randomUUID(),
                    ...(initialTemplates.some((item) => item.id === tpl.id) ? { sourceId: tpl.id } : {}),
                    title: `${tpl.title} (Salinan)`,
                    status: "Draft",
                  });
                }}
              />
            );
          })}

          <AddTemplateCard
            description="Salinan bisa diubah khusus untuk event ini tanpa mengubah template aslinya."
            onClick={createNewTemplate}
          />
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: Pengaturan Template ID Card & Piagam (3 Cards + Live Preview)
  // =========================================================================
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => setActiveId(null)}
            className="mt-1 w-9 h-9 rounded-lg bg-white border border-[#e0e0e0] hover:bg-slate-50 flex items-center justify-center text-[#20324a] shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#333333]">
              Pengaturan Template Piagam & ID Card
            </h1>
            <p className="text-xs sm:text-sm text-[#616c60]">
              Atur ukuran canvas, posisi foto, dan lapisan teks dinamis dengan
              pratinjau langsung.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={saving} onClick={() => save({ ...active, status: "Draft" })}>Simpan Draf</Button>
          <Button disabled={saving} onClick={() => save({ ...active, status: "Set" })}>Tandai Siap Digunakan</Button>
        </div>
      </div>

      {error && <p role="alert" className="alert-error">{error}</p>}
      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} className="font-bold">
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_390px] gap-4 items-start">
        {/* Left: 3 Structured Input Cards */}
        <div className="space-y-4">
          {/* Card 1 */}
          <div className="bg-white rounded-2xl border border-[#e0e0e0] p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#20324a]">
              1. Ukuran Canvas, Tipe & Jabatan
            </h2>
            <label className="form-field">Nama Template
              <input value={active.title} onChange={(e) => updateActive({ title: e.target.value })} maxLength={160} />
            </label>
            <label className="form-field">Bahasa Template
              <select value={active.language} onChange={(e) => updateActive({ language: e.target.value === "en" ? "en" : "id" })}>
                <option value="id">Bahasa Indonesia</option><option value="en">English</option>
              </select>
            </label>
            {active.type === "PIAGAM" && <>
              <label className="form-field">Cakupan Piagam
                <select value={active.scopeType} onChange={(e) => updateActive({ scopeType: e.target.value as CardTemplate["scopeType"], scopeValue: "" })}>
                  <option value="DEFAULT">Semua Kelas</option>
                  <option value="CLASSIFICATION">Klasifikasi</option>
                  <option value="CLASS">Kelas</option>
                </select>
              </label>
              {active.scopeType !== "DEFAULT" && <label className="form-field">Kode {active.scopeType === "CLASS" ? "Kelas" : "Klasifikasi"}
                <input value={active.scopeValue} onChange={(e) => updateActive({ scopeValue: e.target.value })} />
              </label>}
            </>}
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>Panjang (mm) *</span>
                <input
                  type="number"
                  value={active.heightMm}
                  onChange={(e) =>
                    updateActive({ heightMm: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-[#e0e0e0] px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>Lebar (mm) *</span>
                <input
                  type="number"
                  value={active.widthMm}
                  onChange={(e) =>
                    updateActive({ widthMm: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-[#e0e0e0] px-3 py-2 text-sm font-normal"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-6 text-xs">
              <div className="space-y-1.5">
                <span className="block font-semibold text-slate-700">Tipe *</span>
                <div className="flex items-center gap-4">
                  {(["ID_CARD", "PIAGAM"] as const).map((tp) => (
                    <label key={tp} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={active.type === tp}
                        onChange={() => updateActive({ type: tp })}
                        className="accent-[#20324a]"
                      />
                      <span>{tp === "ID_CARD" ? "ID Card" : "Piagam"}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="block font-semibold text-slate-700">Jabatan *</span>
                <div className="flex flex-wrap items-center gap-3">
                  {(["Atlet", "Coach", "Ast. Coach", "Official"] as const).map(
                    (rl) => (
                      <label
                        key={rl}
                        className="inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <input
                          type="radio"
                          checked={active.role === rl}
                          onChange={() => updateActive({ role: rl })}
                          className="accent-[#20324a]"
                        />
                        <span>{rl}</span>
                      </label>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Area Foto */}
          <div className="bg-white rounded-2xl border border-[#e0e0e0] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#20324a]">
                2. Area Foto (Use Picture)
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <span>Use Picture</span>
                <input
                  type="checkbox"
                  checked={active.usePicture}
                  onChange={(e) => updateActive({ usePicture: e.target.checked })}
                  className="w-4 h-4 accent-[#20324a]"
                />
              </label>
            </div>
            {active.usePicture && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Kiri (mm) *", key: "picLeft" as const },
                  { label: "Atas (mm) *", key: "picTop" as const },
                  { label: "Panjang (mm) *", key: "picWidth" as const },
                  { label: "Lebar (mm) *", key: "picHeight" as const },
                ].map(({ label, key }) => (
                  <label
                    key={key}
                    className="space-y-1 text-xs font-semibold text-slate-700"
                  >
                    <span>{label}</span>
                    <input
                      type="number"
                      value={active[key]}
                      onChange={(e) =>
                        updateActive({ [key]: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-[#e0e0e0] px-3 py-2 text-sm font-normal"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Card 3: Teks & Koordinat */}
          <div className="bg-white rounded-2xl border border-[#e0e0e0] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#20324a]">
                  3. Teks & Koordinat Posisi *
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Placeholder tersedia: <code>{"{Nama}"}</code>,{" "}
                  <code>{"{ID}"}</code>, <code>{"{Tim}"}</code>,{" "}
                  <code>{"{Kelas}"}</code>
                </p>
              </div>
              <button
                type="button"
                onClick={addLayer}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#20324a] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Baris
              </button>
            </div>

            <div className="space-y-2.5">
              {active.layers.map((layer) => (
                <div
                  key={layer.id}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_72px_72px_72px_32px] gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <div className="flex items-center gap-1.5 bg-white rounded-lg border border-[#e0e0e0] px-2.5 py-1.5">
                    <input
                      value={layer.text}
                      onChange={(e) =>
                        updateLayer(layer.id, { text: e.target.value })
                      }
                      className="flex-1 text-xs font-medium text-slate-800 focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateLayer(layer.id, {
                          align:
                            layer.align === "left"
                              ? "center"
                              : layer.align === "center"
                                ? "right"
                                : "left",
                        })
                      }
                      className="p-1 rounded hover:bg-slate-100 text-slate-600"
                      title="Align"
                    >
                      {layer.align === "left" ? (
                        <AlignLeft className="w-3.5 h-3.5" />
                      ) : layer.align === "right" ? (
                        <AlignRight className="w-3.5 h-3.5" />
                      ) : (
                        <AlignCenter className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLayer(layer.id, { bold: !layer.bold })
                      }
                      className={`w-6 h-6 rounded text-[11px] font-bold ${
                        layer.bold
                          ? "bg-[#20324a] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLayer(layer.id, { italic: !layer.italic })
                      }
                      className={`w-6 h-6 rounded text-[11px] italic font-semibold ${
                        layer.italic
                          ? "bg-[#20324a] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      I
                    </button>
                  </div>
                  <input
                    type="number"
                    value={layer.fontSize}
                    onChange={(e) =>
                      updateLayer(layer.id, {
                        fontSize: Number(e.target.value) || 10,
                      })
                    }
                    title="Font (pt)"
                    className="rounded-lg border border-[#e0e0e0] bg-white px-2 py-1.5 text-xs text-center"
                  />
                  <input
                    type="number"
                    value={layer.leftMm}
                    onChange={(e) =>
                      updateLayer(layer.id, {
                        leftMm: Number(e.target.value) || 0,
                      })
                    }
                    title="Kiri (mm)"
                    className="rounded-lg border border-[#e0e0e0] bg-white px-2 py-1.5 text-xs text-center"
                  />
                  <input
                    type="number"
                    value={layer.topMm}
                    onChange={(e) =>
                      updateLayer(layer.id, {
                        topMm: Number(e.target.value) || 0,
                      })
                    }
                    title="Atas (mm)"
                    className="rounded-lg border border-[#e0e0e0] bg-white px-2 py-1.5 text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={() => removeLayer(layer.id)}
                    className="w-8 h-8 rounded-lg hover:bg-red-50 text-red-600 flex items-center justify-center"
                    aria-label="Hapus baris"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Preview Panel */}
        <div className="bg-white rounded-2xl border border-[#e0e0e0] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#20324a]">
              Live Preview · Raka Pratama
            </span>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
              {active.widthMm} × {active.heightMm} mm
            </span>
          </div>

          <div className="rounded-xl bg-[#f4f6f9] p-3">
            <div ref={canvas} className="relative mx-auto w-full overflow-hidden border bg-white"
                style={{ aspectRatio: Math.max(active.widthMm, 1) / Math.max(active.heightMm, 1), containerType: "inline-size" }}>
              {active.usePicture && <div className="absolute grid place-items-center border bg-blue-50 text-xs text-blue-800"
                style={{ left: `${active.picLeft * 100 / active.widthMm}%`, top: `${active.picTop * 100 / active.heightMm}%`,
                  width: `${active.picWidth * 100 / active.widthMm}%`, height: `${active.picHeight * 100 / active.heightMm}%` }}>FOTO</div>}
              {active.layers.map((layer) => (
                <button type="button" key={layer.id} className="absolute max-w-full touch-none cursor-move select-none whitespace-pre-wrap leading-none text-[#20324a]"
                  style={{ left: `${layer.leftMm * 100 / active.widthMm}%`, top: `${layer.topMm * 100 / active.heightMm}%`,
                    transform: layer.align === "center" ? "translateX(-50%)" : layer.align === "right" ? "translateX(-100%)" : undefined,
                    textAlign: layer.align, fontSize: `${layer.fontSize * 25.4 / 72 * 100 / active.widthMm}cqw`,
                    fontWeight: layer.bold ? 700 : 400, fontStyle: layer.italic ? "italic" : "normal" }}
                  onPointerDown={(event) => {
                    drag.current = { id: layer.id, left: layer.leftMm, top: layer.topMm };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    const bounds = canvas.current?.getBoundingClientRect();
                    const origin = drag.current;
                    if (!bounds || origin?.id !== layer.id || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                    const left = origin.left + event.movementX * active.widthMm / bounds.width;
                    const top = origin.top + event.movementY * active.heightMm / bounds.height;
                    origin.left = Math.max(0, Math.min(active.widthMm, left));
                    origin.top = Math.max(0, Math.min(active.heightMm, top));
                    updateLayer(layer.id, { leftMm: Math.round(origin.left * 10) / 10, topMm: Math.round(origin.top * 10) / 10 });
                  }}
                  onLostPointerCapture={() => { drag.current = null; }}>
                  {fillTemplateText(layer.text, SAMPLE_MAP)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
