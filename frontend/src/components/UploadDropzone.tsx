"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  GitBranch,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";

const ACCEPTED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".pdf"]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

interface UploadDropzoneProps {
  onAnalyze: (file: File) => Promise<void>;
  onLoadSample: () => void;
  isAnalyzing: boolean;
  stageLabel: string;
  errorMessage: string | null;
  onClearError: () => void;
}

export function UploadDropzone({
  onAnalyze,
  onLoadSample,
  isAnalyzing,
  stageLabel,
  errorMessage,
  onClearError,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectFile = useCallback(
    (file: File | null) => {
      onClearError();
      setLocalError(null);
      if (!file) return;

      const dotIndex = file.name.lastIndexOf(".");
      const ext = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : "";
      if (!ACCEPTED_EXTENSIONS.has(ext)) {
        setLocalError(
          `Unsupported file type '${ext || "unknown"}'. Upload a PNG, JPG/JPEG, or PDF diagram.`
        );
        return;
      }
      if (file.size === 0) {
        setLocalError("The selected file is empty (0 bytes).");
        return;
      }
      if (file.size > MAX_SIZE_BYTES) {
        setLocalError("File exceeds the 10 MB upload limit.");
        return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (ext !== ".pdf") {
        setPreviewUrl(URL.createObjectURL(file));
      } else {
        setPreviewUrl(null);
      }
      setSelectedFile(file);
    },
    [onClearError, previewUrl]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] || null;
    selectFile(file);
  };

  const handleAnalyzeClick = async () => {
    if (!selectedFile || isAnalyzing) return;
    await onAnalyze(selectedFile);
  };

  const activeError = localError || errorMessage;

  return (
    <div className="bg-blueprint-dots flex min-h-[calc(100vh-57px)] flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-[780px] text-center">
        {/* Floating editorial feature pills (Dub signature) */}
        <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ash bg-canvas-white px-3.5 py-1.5 text-[13px] font-medium text-charcoal">
            <Sparkles className="h-3.5 w-3.5 text-tangerine" />
            Multimodal Vision Extraction
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ash bg-canvas-white px-3.5 py-1.5 text-[13px] font-medium text-charcoal">
            <CheckCircle2 className="h-3.5 w-3.5 text-vivid-green" />
            Pydantic Schema Validated
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ash bg-canvas-white px-3.5 py-1.5 text-[13px] font-medium text-charcoal">
            <GitBranch className="h-3.5 w-3.5 text-lavender" />
            Interactive Graph &amp; JSON Export
          </span>
        </div>

        <h1 className="mx-auto max-w-[640px] font-display text-[36px] font-medium leading-[1.08] tracking-[-0.02em] text-charcoal sm:text-[44px]">
          Turn static diagrams into structured architecture models.
        </h1>
        <p className="mx-auto mt-3 max-w-[540px] text-[15px] leading-[1.55] text-steel">
          Upload a system diagram in PNG, JPG, or PDF. DevMap extracts components,
          relationships, and visual evidence into an editable graph.
        </p>

        {/* Elevated Showcase Upload Frame */}
        <div className="mt-8 rounded-[16px] border border-ash bg-canvas-white p-4 text-left shadow-[0_0_0_4px_rgba(0,0,0,0.06)] sm:p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !isAnalyzing && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !isAnalyzing) {
                inputRef.current?.click();
              }
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed px-6 py-10 transition-colors ${
              isDragging
                ? "border-electric-blue bg-[#eff6ff]/50"
                : "border-smoke bg-muted-alt hover:border-pebble hover:bg-paper-mist/70"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.pdf"
              className="hidden"
              onChange={(e) => selectFile(e.target.files?.[0] || null)}
            />

            {selectedFile ? (
              <div className="flex w-full flex-col items-center gap-3">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Selected diagram preview"
                    className="max-h-48 rounded-[8px] border border-ash bg-canvas-white object-contain p-1"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-[12px] border border-ash bg-canvas-white">
                    <FileText className="h-7 w-7 text-electric-blue" />
                  </div>
                )}
                <div className="text-center">
                  <p className="text-[14px] font-medium text-charcoal">
                    {selectedFile.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] text-fog">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[10px] border border-ash bg-canvas-white">
                  <Upload className="h-5 w-5 text-electric-blue" />
                </div>
                <p className="text-[14px] font-medium text-charcoal">
                  Drop your architecture diagram here, or{" "}
                  <span className="text-electric-blue underline underline-offset-2">
                    browse files
                  </span>
                </p>
                <p className="mt-1 font-mono text-[12px] text-fog">
                  Supports PNG, JPG/JPEG, PDF · Max 10 MB
                </p>
              </>
            )}
          </div>

          {activeError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-tangerine/40 bg-[#fff7ed] px-3.5 py-2.5 text-[13px] text-charcoal">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-tangerine" />
              <span>{activeError}</span>
            </div>
          )}

          {isAnalyzing && (
            <div className="mt-4 flex items-center justify-between rounded-[8px] border border-ash bg-paper-mist px-3.5 py-2.5 text-[13px] text-charcoal">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-electric-blue" />
                <span className="font-medium">{stageLabel}</span>
              </div>
              <span className="font-mono text-[11px] text-fog">
                OpenCV → Gemini Vision → Pydantic
              </span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isAnalyzing}
              className="rounded-[8px] border border-ash bg-canvas-white px-4 py-2 text-[13px] font-medium text-charcoal transition-colors hover:bg-paper-mist disabled:opacity-50"
            >
              Load Sample Architecture
            </button>

            <button
              type="button"
              onClick={handleAnalyzeClick}
              disabled={!selectedFile || isAnalyzing}
              className="inline-flex items-center gap-2 rounded-[8px] bg-primary-action-fill px-5 py-2 text-[13px] font-medium text-canvas-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  Analyze Diagram
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
