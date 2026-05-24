"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Captions, Loader2, Trash2, Upload, AlertCircle, CheckCircle2 } from "lucide-react";

type Caption = {
  srclang: string;
  label: string;
};

type Props = {
  bunnyVideoId: string;
};

const LANGUAGES: { code: string; label: string }[] = [
  { code: "pt", label: "Português" },
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "ko", label: "한국어" },
  { code: "ja", label: "日本語" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
];

export function LessonCaptionUpload({ bunnyVideoId }: Props) {
  const t = useTranslations("admin.captionUpload");
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [srclang, setSrclang] = useState("pt");
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function loadCaptions() {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/bunny/captions/list?videoId=${bunnyVideoId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { captions: Caption[] };
      setCaptions(data.captions ?? []);
    } catch {
      setCaptions([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCaptions();
  }, [bunnyVideoId]);

  async function handleFile(file: File) {
    setMessage(null);

    if (!/\.(srt|vtt)$/i.test(file.name)) {
      setMessage({ type: "error", text: t("errorType") });
      return;
    }

    const lang = LANGUAGES.find((l) => l.code === srclang);
    if (!lang) {
      setMessage({ type: "error", text: t("errorLang") });
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.append("videoId", bunnyVideoId);
      form.append("srclang", srclang);
      form.append("label", lang.label);
      form.append("file", file);

      const res = await fetch("/api/admin/bunny/captions/upload", {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }
      setMessage({ type: "ok", text: t("successUpload", { lang: lang.label }) });
      await loadCaptions();
    } catch (err) {
      setMessage({
        type: "error",
        text: t("errorUpload", { message: err instanceof Error ? err.message : "upload failed" }),
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(lang: string) {
    if (!confirm(t("removeConfirm", { lang }))) return;
    setMessage(null);
    try {
      const res = await fetch("/api/admin/bunny/captions/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: bunnyVideoId, srclang: lang }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }
      setMessage({ type: "ok", text: t("successRemove") });
      await loadCaptions();
    } catch (err) {
      setMessage({
        type: "error",
        text: t("errorRemove", { message: err instanceof Error ? err.message : "delete failed" }),
      });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Captions className="h-3.5 w-3.5 text-gray-text" />
        <select
          value={srclang}
          onChange={(e) => setSrclang(e.target.value)}
          disabled={uploading}
          className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-white focus:border-gold focus:outline-none disabled:opacity-50"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code} className="bg-dark-lighter">
              {l.label} ({l.code})
            </option>
          ))}
        </select>

        <input
          ref={fileRef}
          type="file"
          accept=".srt,.vtt"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:border-gold hover:text-gold disabled:opacity-50"
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t("uploading")}
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              {t("upload")}
            </>
          )}
        </button>
      </div>

      {!loading && captions.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {captions.map((c) => (
            <li
              key={c.srclang}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-gray-text"
            >
              <span className="text-green-400">{c.label}</span>
              <span className="text-gray-text/60">·</span>
              <span className="uppercase">{c.srclang}</span>
              <button
                type="button"
                onClick={() => handleDelete(c.srclang)}
                className="ml-1 text-red-400 transition-colors hover:text-red-300"
                title={t("removeTooltip")}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {message && (
        <p
          className={`flex items-center gap-1.5 text-[11px] ${
            message.type === "ok" ? "text-green-400" : "text-red-400"
          }`}
        >
          {message.type === "error" ? (
            <AlertCircle className="h-3 w-3" />
          ) : (
            <CheckCircle2 className="h-3 w-3" />
          )}
          {message.text}
        </p>
      )}
    </div>
  );
}
