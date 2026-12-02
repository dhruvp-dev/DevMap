"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ArrowCounterClockwise,
  ArrowsDownUp,
  ArrowsLeftRight,
  ChatCircleText,
  Code,
  DownloadSimple,
  SlidersHorizontal,
  UploadSimple,
} from "@/components/Icons";

import { ArchitectureGraph } from "@/components/ArchitectureGraph";
import { ChatPanel } from "@/components/ChatPanel";
import { InspectorPanel } from "@/components/InspectorPanel";
import { JsonPreviewModal } from "@/components/JsonPreviewModal";
import { UploadDropzone } from "@/components/UploadDropzone";
import { downloadArchitectureJson } from "@/lib/export";
import { LayoutDirection } from "@/lib/layout";
import { SAMPLE_ARCHITECTURE_MODEL } from "@/lib/sampleModel";
import {
  AnalyzeResponse,
  ArchComponent,
  ArchConnection,
  ArchitectureModel,
  ChatSuggestionPatch,
  ConnectionStatus,
  LOW_CONFIDENCE_THRESHOLD,
} from "@/types/architecture";

function nextSequentialId(prefix: string, existingIds: string[]): string {
  const used = new Set(existingIds);
  let idx = existingIds.length + 1;
  while (used.has(`${prefix}_${idx}`)) {
    idx += 1;
  }
  return `${prefix}_${idx}`;
}

export default function HomePage() {
  const [model, setModel] = useState<ArchitectureModel | null>(null);
  const [initialModel, setInitialModel] = useState<ArchitectureModel | null>(null);
  const [hasManualEdits, setHasManualEdits] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [stageLabel, setStageLabel] = useState("Uploading diagram...");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [layoutDirection, setLayoutDirection] = useState<LayoutDirection>("LR");
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [rightTab, setRightTab] = useState<"inspector" | "chat">("inspector");

  const loadModel = useCallback((loaded: ArchitectureModel) => {
    setModel(loaded);
    setInitialModel(structuredClone(loaded));
    setHasManualEdits(false);
    setSelectedComponentId(null);
    setSelectedConnectionId(null);
    setLayoutVersion((v) => v + 1);
  }, []);

  const handleAnalyze = useCallback(
    async (file: File) => {
      setIsAnalyzing(true);
      setErrorMessage(null);
      setStageLabel("Uploading and validating diagram...");

      const stageTimer1 = setTimeout(
        () => setStageLabel("Preprocessing image & running Gemini Vision..."),
        700
      );
      const stageTimer2 = setTimeout(
        () => setStageLabel("Validating extracted schema..."),
        2400
      );

      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/analyze", {
          method: "POST",
          body: formData,
        });

        const payload = (await response.json()) as AnalyzeResponse;
        if (!response.ok || !payload.success || !payload.data) {
          throw new Error(
            payload.error || `Analysis failed with status ${response.status}.`
          );
        }

        loadModel(payload.data);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to analyze diagram. Please check the backend server.";
        setErrorMessage(msg);
      } finally {
        clearTimeout(stageTimer1);
        clearTimeout(stageTimer2);
        setIsAnalyzing(false);
      }
    },
    [loadModel]
  );

  const handleUpdateComponent = useCallback(
    (id: string, patch: Partial<ArchComponent>) => {
      setModel((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          components: prev.components.map((c) =>
            c.id === id ? { ...c, ...patch } : c
          ),
        };
      });
      setHasManualEdits(true);
    },
    []
  );

  const handleDeleteComponent = useCallback((id: string) => {
    setModel((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        components: prev.components.filter((c) => c.id !== id),
        connections: prev.connections.filter(
          (e) => e.source !== id && e.target !== id
        ),
      };
    });
    setSelectedComponentId((curr) => (curr === id ? null : curr));
    setHasManualEdits(true);
  }, []);

  const handleAddComponent = useCallback(
    (input: Omit<ArchComponent, "id" | "confidence">) => {
      setModel((prev) => {
        if (!prev) return prev;
        const id = nextSequentialId(
          "component",
          prev.components.map((c) => c.id)
        );
        const created: ArchComponent = {
          ...input,
          id,
          confidence: 1.0,
        };
        setSelectedComponentId(id);
        setSelectedConnectionId(null);
        return {
          ...prev,
          components: [...prev.components, created],
        };
      });
      setHasManualEdits(true);
    },
    []
  );

  const handleUpdateConnection = useCallback(
    (id: string, patch: Partial<ArchConnection>) => {
      setModel((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          connections: prev.connections.map((e) =>
            e.id === id ? { ...e, ...patch } : e
          ),
        };
      });
      setHasManualEdits(true);
    },
    []
  );

  const handleDeleteConnection = useCallback((id: string) => {
    setModel((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        connections: prev.connections.filter((e) => e.id !== id),
      };
    });
    setSelectedConnectionId((curr) => (curr === id ? null : curr));
    setHasManualEdits(true);
  }, []);

  const handleAddConnection = useCallback(
    (input: {
      source: string;
      target: string;
      relationship: string;
      description: string;
      status: ConnectionStatus;
    }) => {
      setModel((prev) => {
        if (!prev) return prev;
        const id = nextSequentialId(
          "connection",
          prev.connections.map((e) => e.id)
        );
        const created: ArchConnection = {
          id,
          source: input.source,
          target: input.target,
          relationship: input.relationship,
          description: input.description,
          confidence: 1.0,
          evidence: "Manually added by user",
          status: input.status,
        };
        setSelectedConnectionId(id);
        setSelectedComponentId(null);
        return {
          ...prev,
          connections: [...prev.connections, created],
        };
      });
      setHasManualEdits(true);
    },
    []
  );

  const handleCanvasConnect = useCallback(
    (source: string, target: string) => {
      handleAddConnection({
        source,
        target,
        relationship: "connects_to",
        description: "Manually connected in graph editor",
        status: "detected",
      });
    },
    [handleAddConnection]
  );

  const handleApplyChatSuggestion = useCallback(
    (suggestion: ChatSuggestionPatch) => {
      setModel((prev) => {
        if (!prev) return prev;

        const usedCompIds = new Set(prev.components.map((c) => c.id));
        const idRemap = new Map<string, string>();
        const newComponents: ArchComponent[] = [];

        for (const comp of suggestion.add_components) {
          const nextId = usedCompIds.has(comp.id)
            ? nextSequentialId("component", Array.from(usedCompIds))
            : comp.id;
          usedCompIds.add(nextId);
          idRemap.set(comp.id, nextId);
          newComponents.push({ ...comp, id: nextId });
        }

        const usedConnIds = new Set(prev.connections.map((e) => e.id));
        const newConnections: ArchConnection[] = [];

        for (const conn of suggestion.add_connections) {
          const source = idRemap.get(conn.source) ?? conn.source;
          const target = idRemap.get(conn.target) ?? conn.target;
          if (
            !usedCompIds.has(source) ||
            !usedCompIds.has(target) ||
            source === target
          ) {
            continue;
          }
          const nextConnId = usedConnIds.has(conn.id)
            ? nextSequentialId("connection", Array.from(usedConnIds))
            : conn.id;
          usedConnIds.add(nextConnId);
          newConnections.push({
            ...conn,
            id: nextConnId,
            source,
            target,
          });
        }

        return {
          ...prev,
          components: [...prev.components, ...newComponents],
          connections: [...prev.connections, ...newConnections],
        };
      });
      setLayoutVersion((v) => v + 1);
      setHasManualEdits(true);
    },
    []
  );

  const selectedComponent = useMemo(
    () => model?.components.find((c) => c.id === selectedComponentId) ?? null,
    [model, selectedComponentId]
  );

  const selectedConnection = useMemo(
    () => model?.connections.find((e) => e.id === selectedConnectionId) ?? null,
    [model, selectedConnectionId]
  );

  const reviewCount = useMemo(() => {
    if (!model) return 0;
    return (
      model.components.filter((c) => c.confidence < LOW_CONFIDENCE_THRESHOLD)
        .length +
      model.connections.filter((e) => e.confidence < LOW_CONFIDENCE_THRESHOLD)
        .length
    );
  }, [model]);

  return (
    <div className="flex h-screen flex-col bg-canvas-white">
      {/* Top Editorial Navigation Bar */}
      <header className="flex h-[57px] shrink-0 items-center justify-between border-b border-ash bg-canvas-white px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className="dub-brand-mark h-5 w-5 shrink-0 rounded-full border border-ash"
              aria-hidden="true"
            />
            <span className="text-[15px] font-semibold tracking-tight text-midnight-ink">
              DevMap
            </span>
          </div>
          <span className="hidden rounded-[5px] border border-ash bg-paper-mist px-1.5 py-0.5 font-mono text-[11px] text-steel sm:inline-block">
            MVP
          </span>

          {model && (
            <>
              <span className="text-ash">/</span>
              <input
                type="text"
                aria-label="Architecture name"
                value={model.architecture_name}
                onChange={(e) => {
                  setModel({ ...model, architecture_name: e.target.value });
                  setHasManualEdits(true);
                }}
                className="w-40 truncate rounded-[6px] border border-transparent px-2 py-1 text-[14px] font-medium text-charcoal hover:border-ash focus:border-charcoal focus:outline-none sm:w-64"
              />
            </>
          )}
        </div>

        {model ? (
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1.5 lg:flex">
              <span className="rounded-[5px] border border-ash bg-canvas-white px-2 py-1 font-mono text-[11px] text-graphite">
                {model.components.length} nodes
              </span>
              <span className="rounded-[5px] border border-ash bg-canvas-white px-2 py-1 font-mono text-[11px] text-graphite">
                {model.connections.length} edges
              </span>
              {reviewCount > 0 && (
                <span className="rounded-[5px] bg-[#fff7ed] px-2 py-1 font-mono text-[11px] font-medium text-tangerine">
                  {reviewCount} to review
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setLayoutDirection((d) => (d === "LR" ? "TB" : "LR"));
              }}
              title="Toggle graph layout direction"
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-ash bg-canvas-white px-3 py-1.5 text-[12px] font-medium text-charcoal hover:bg-paper-mist"
            >
              {layoutDirection === "LR" ? (
                <ArrowsLeftRight className="h-3.5 w-3.5 text-steel" />
              ) : (
                <ArrowsDownUp className="h-3.5 w-3.5 text-steel" />
              )}
              <span className="hidden sm:inline">{layoutDirection}</span>
            </button>

            {hasManualEdits && initialModel && (
              <button
                type="button"
                onClick={() => loadModel(structuredClone(initialModel))}
                title="Reset to original AI extraction"
                className="inline-flex items-center gap-1.5 rounded-[7px] border border-ash bg-canvas-white px-3 py-1.5 text-[12px] font-medium text-charcoal hover:bg-paper-mist"
              >
                <ArrowCounterClockwise className="h-3.5 w-3.5 text-steel" />
                <span className="hidden md:inline">Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowJsonModal(true)}
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-ash bg-canvas-white px-3 py-1.5 text-[12px] font-medium text-charcoal hover:bg-paper-mist"
            >
              <Code className="h-3.5 w-3.5 text-steel" />
              <span className="hidden sm:inline">JSON</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setModel(null);
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-ash bg-canvas-white px-3 py-1.5 text-[12px] font-medium text-charcoal hover:bg-paper-mist"
            >
              <UploadSimple className="h-3.5 w-3.5 text-steel" />
              <span className="hidden sm:inline">New</span>
            </button>

            <button
              type="button"
              onClick={() => downloadArchitectureJson(model, hasManualEdits)}
              className="inline-flex items-center gap-1.5 rounded-[7px] bg-primary-action-fill px-3.5 py-1.5 text-[12px] font-medium text-canvas-white hover:opacity-90"
            >
              <DownloadSimple className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[12px] text-fog">
            <span className="hidden sm:inline">Diagram → JSON → Graph</span>
          </div>
        )}
      </header>

      {/* Main Content */}
      {model ? (
        <main className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div className="min-h-[360px] flex-1">
            {model.components.length === 0 ? (
              <div className="bg-blueprint-dots flex h-full flex-col items-center justify-center p-8 text-center">
                <div className="max-w-md rounded-[12px] border border-ash bg-canvas-white p-6">
                  <h2 className="text-[16px] font-semibold text-charcoal">
                    No components detected
                  </h2>
                  <p className="mt-1.5 text-[13px] text-steel">
                    The vision model could not identify software architecture
                    components in this file. You can add components manually in
                    the right panel or upload a clearer diagram.
                  </p>
                </div>
              </div>
            ) : (
              <ArchitectureGraph
                components={model.components}
                connections={model.connections}
                layoutDirection={layoutDirection}
                layoutVersion={layoutVersion}
                selectedComponentId={selectedComponentId}
                selectedConnectionId={selectedConnectionId}
                onSelectComponent={(id) => {
                  setSelectedComponentId(id);
                  if (id) setRightTab("inspector");
                }}
                onSelectConnection={(id) => {
                  setSelectedConnectionId(id);
                  if (id) setRightTab("inspector");
                }}
                onCreateConnection={handleCanvasConnect}
                onDeleteComponent={handleDeleteComponent}
                onDeleteConnection={handleDeleteConnection}
              />
            )}
          </div>

          <aside className="flex h-full w-full flex-col border-l border-ash bg-canvas-white md:w-[360px]">
            <div className="flex shrink-0 items-center gap-1 border-b border-ash bg-muted-alt p-1.5">
              <button
                type="button"
                onClick={() => setRightTab("inspector")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  rightTab === "inspector"
                    ? "border border-ash bg-canvas-white text-charcoal"
                    : "text-steel hover:text-charcoal"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Inspector
              </button>
              <button
                type="button"
                onClick={() => setRightTab("chat")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  rightTab === "chat"
                    ? "border border-ash bg-canvas-white text-charcoal"
                    : "text-steel hover:text-charcoal"
                }`}
              >
                <ChatCircleText className="h-3.5 w-3.5 text-electric-blue" weight="duotone" />
                AI Chat
              </button>
            </div>

            {rightTab === "inspector" ? (
              <InspectorPanel
                components={model.components}
                connections={model.connections}
                warnings={model.metadata.warnings ?? []}
                selectedComponent={selectedComponent}
                selectedConnection={selectedConnection}
                onSelectComponent={setSelectedComponentId}
                onSelectConnection={setSelectedConnectionId}
                onUpdateComponent={handleUpdateComponent}
                onDeleteComponent={handleDeleteComponent}
                onAddComponent={handleAddComponent}
                onUpdateConnection={handleUpdateConnection}
                onDeleteConnection={handleDeleteConnection}
                onAddConnection={handleAddConnection}
              />
            ) : (
              <ChatPanel
                model={model}
                onApplySuggestion={handleApplyChatSuggestion}
              />
            )}
          </aside>
        </main>
      ) : (
        <UploadDropzone
          onAnalyze={handleAnalyze}
          onLoadSample={() => loadModel(structuredClone(SAMPLE_ARCHITECTURE_MODEL))}
          isAnalyzing={isAnalyzing}
          stageLabel={stageLabel}
          errorMessage={errorMessage}
          onClearError={() => setErrorMessage(null)}
        />
      )}

      {showJsonModal && model && (
        <JsonPreviewModal
          model={model}
          hasManualEdits={hasManualEdits}
          onClose={() => setShowJsonModal(false)}
        />
      )}
    </div>
  );
}
