"use client";

import { useState } from "react";

import { Check, Copy, DownloadSimple, X } from "@/components/Icons";
import { buildExportPayload, downloadArchitectureJson } from "@/lib/export";
import { ArchitectureModel } from "@/types/architecture";

interface JsonPreviewModalProps {
  model: ArchitectureModel;
  hasManualEdits: boolean;
  onClose: () => void;
}

export function JsonPreviewModal({
  model,
  hasManualEdits,
  onClose,
}: JsonPreviewModalProps) {
  const [copied, setCopied] = useState(false);
  const payload = buildExportPayload(model, hasManualEdits);
  const formatted = JSON.stringify(payload, null, 2);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/25 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[85vh] w-full max-w-[740px] flex-col rounded-[14px] border border-ash bg-canvas-white shadow-[0_10px_25px_-5px_rgba(0,0,0,0.12)]">
        <div className="flex items-center justify-between border-b border-ash px-5 py-3.5">
          <div>
            <h3 className="text-[15px] font-semibold text-charcoal">
              Architecture JSON Model
            </h3>
            <p className="text-[12px] text-fog">
              Validated schema output reflecting your current graph edits
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[7px] border border-ash p-1.5 text-steel hover:bg-paper-mist"
            aria-label="Close JSON preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <pre className="flex-1 overflow-auto bg-muted-alt p-4 font-mono text-[12px] leading-[1.45] text-charcoal">
          {formatted}
        </pre>

        <div className="flex items-center justify-end gap-2 border-t border-ash px-5 py-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-ash bg-canvas-white px-3.5 py-1.5 text-[13px] font-medium text-charcoal hover:bg-paper-mist"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-vivid-green" weight="bold" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy JSON
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => downloadArchitectureJson(model, hasManualEdits)}
            className="inline-flex items-center gap-1.5 rounded-[7px] bg-primary-action-fill px-4 py-1.5 text-[13px] font-medium text-canvas-white hover:opacity-90"
          >
            <DownloadSimple className="h-3.5 w-3.5" />
            Download JSON
          </button>
        </div>
      </div>
    </div>
  );
}
