"use client";

import { useState } from "react";
import {
  Check,
  LinkSimple,
  Plus,
  Trash,
  Warning,
  X,
} from "@/components/Icons";

import {
  ArchComponent,
  ArchConnection,
  COMPONENT_CATEGORY_META,
  COMPONENT_TYPES,
  ComponentType,
  ConnectionStatus,
  LOW_CONFIDENCE_THRESHOLD,
} from "@/types/architecture";

interface InspectorPanelProps {
  components: ArchComponent[];
  connections: ArchConnection[];
  warnings: string[];
  selectedComponent: ArchComponent | null;
  selectedConnection: ArchConnection | null;
  onSelectComponent: (id: string | null) => void;
  onSelectConnection: (id: string | null) => void;
  onUpdateComponent: (id: string, patch: Partial<ArchComponent>) => void;
  onDeleteComponent: (id: string) => void;
  onAddComponent: (input: Omit<ArchComponent, "id" | "confidence">) => void;
  onUpdateConnection: (id: string, patch: Partial<ArchConnection>) => void;
  onDeleteConnection: (id: string) => void;
  onAddConnection: (input: {
    source: string;
    target: string;
    relationship: string;
    description: string;
    status: ConnectionStatus;
  }) => void;
}

const INPUT_CLASS =
  "w-full rounded-[6px] border border-charcoal bg-canvas-white px-2.5 py-1.5 text-[13px] text-charcoal focus:border-electric-blue focus:outline-none";

export function InspectorPanel({
  components,
  connections,
  warnings,
  selectedComponent,
  selectedConnection,
  onSelectComponent,
  onSelectConnection,
  onUpdateComponent,
  onDeleteComponent,
  onAddComponent,
  onUpdateConnection,
  onDeleteConnection,
  onAddConnection,
}: InspectorPanelProps) {
  const [showAddComponent, setShowAddComponent] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ComponentType>("backend");
  const [newTech, setNewTech] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const [showAddConnection, setShowAddConnection] = useState(false);
  const [connSource, setConnSource] = useState("");
  const [connTarget, setConnTarget] = useState("");
  const [connRel, setConnRel] = useState("http_request");
  const [connDesc, setConnDesc] = useState("");
  const [connStatus, setConnStatus] = useState<ConnectionStatus>("detected");

  const lowConfidenceComponents = components.filter(
    (c) => c.confidence < LOW_CONFIDENCE_THRESHOLD
  );
  const lowConfidenceConnections = connections.filter(
    (e) => e.confidence < LOW_CONFIDENCE_THRESHOLD
  );

  const handleCreateComponent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddComponent({
      name: newName.trim(),
      type: newType,
      technology: newTech.trim() || null,
      description: newDesc.trim() || "Manually added component",
    });
    setNewName("");
    setNewTech("");
    setNewDesc("");
    setShowAddComponent(false);
  };

  const handleCreateConnection = (e: React.FormEvent) => {
    e.preventDefault();
    const src = connSource || components[0]?.id;
    const tgt = connTarget || components[1]?.id || components[0]?.id;
    if (!src || !tgt || src === tgt) return;
    onAddConnection({
      source: src,
      target: tgt,
      relationship: connRel.trim() || "calls",
      description: connDesc.trim() || "Manually added connection",
      status: connStatus,
    });
    setConnRel("http_request");
    setConnDesc("");
    setShowAddConnection(false);
  };

  if (selectedComponent) {
    const pct = Math.round(selectedComponent.confidence * 100);
    const needsReview = selectedComponent.confidence < LOW_CONFIDENCE_THRESHOLD;

    return (
      <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-ash bg-canvas-white p-4 md:w-[350px]">
        <div className="flex items-center justify-between border-b border-ash pb-3">
          <div>
            <span className="font-mono text-[11px] text-fog">
              {selectedComponent.id}
            </span>
            <h2 className="text-[15px] font-semibold text-charcoal">
              Edit Component
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onSelectComponent(null)}
            className="rounded-[8px] border border-ash p-1.5 text-steel hover:bg-paper-mist"
            aria-label="Close component inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div className="flex items-center justify-between rounded-[8px] border border-ash bg-paper-mist px-3 py-2">
            <span className="text-[12px] text-steel">Confidence</span>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-[5px] px-2 py-0.5 font-mono text-[11px] font-medium ${
                  needsReview
                    ? "bg-[#fff7ed] text-tangerine"
                    : "bg-soft-mint text-vivid-green"
                }`}
              >
                {pct}%
              </span>
              {needsReview && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateComponent(selectedComponent.id, { confidence: 1.0 })
                  }
                  className="inline-flex items-center gap-1 rounded-[5px] border border-ash bg-canvas-white px-2 py-0.5 text-[11px] font-medium text-charcoal hover:bg-muted-alt"
                >
                  <Check className="h-3 w-3 text-vivid-green" weight="bold" />
                  Approve
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Component Name
            </label>
            <input
              type="text"
              value={selectedComponent.name}
              onChange={(e) =>
                onUpdateComponent(selectedComponent.id, { name: e.target.value })
              }
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Category
            </label>
            <select
              value={selectedComponent.type}
              onChange={(e) =>
                onUpdateComponent(selectedComponent.id, {
                  type: e.target.value as ComponentType,
                })
              }
              className={INPUT_CLASS}
            >
              {COMPONENT_TYPES.map((typeKey) => (
                <option key={typeKey} value={typeKey}>
                  {COMPONENT_CATEGORY_META[typeKey].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Technology
            </label>
            <input
              type="text"
              value={selectedComponent.technology ?? ""}
              placeholder="e.g. FastAPI, PostgreSQL, Redis"
              onChange={(e) =>
                onUpdateComponent(selectedComponent.id, {
                  technology: e.target.value.trim() ? e.target.value : null,
                })
              }
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Description
            </label>
            <textarea
              rows={3}
              value={selectedComponent.description}
              onChange={(e) =>
                onUpdateComponent(selectedComponent.id, {
                  description: e.target.value,
                })
              }
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onDeleteComponent(selectedComponent.id)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-tangerine/40 bg-canvas-white px-3 py-2 text-[13px] font-medium text-tangerine hover:bg-[#fff7ed]"
            >
              <Trash className="h-3.5 w-3.5" />
              Delete Component
            </button>
          </div>
        </div>
      </aside>
    );
  }

  if (selectedConnection) {
    const pct = Math.round(selectedConnection.confidence * 100);
    const needsReview = selectedConnection.confidence < LOW_CONFIDENCE_THRESHOLD;

    return (
      <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-ash bg-canvas-white p-4 md:w-[350px]">
        <div className="flex items-center justify-between border-b border-ash pb-3">
          <div>
            <span className="font-mono text-[11px] text-fog">
              {selectedConnection.id}
            </span>
            <h2 className="text-[15px] font-semibold text-charcoal">
              Edit Connection
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onSelectConnection(null)}
            className="rounded-[8px] border border-ash p-1.5 text-steel hover:bg-paper-mist"
            aria-label="Close connection inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div className="flex items-center justify-between rounded-[8px] border border-ash bg-paper-mist px-3 py-2">
            <span className="text-[12px] text-steel">Confidence</span>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-[5px] px-2 py-0.5 font-mono text-[11px] font-medium ${
                  needsReview
                    ? "bg-[#fff7ed] text-tangerine"
                    : "bg-soft-mint text-vivid-green"
                }`}
              >
                {pct}%
              </span>
              {needsReview && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConnection(selectedConnection.id, { confidence: 1.0 })
                  }
                  className="inline-flex items-center gap-1 rounded-[5px] border border-ash bg-canvas-white px-2 py-0.5 text-[11px] font-medium text-charcoal hover:bg-muted-alt"
                >
                  <Check className="h-3 w-3 text-vivid-green" weight="bold" />
                  Approve
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Source Component
            </label>
            <select
              value={selectedConnection.source}
              onChange={(e) =>
                onUpdateConnection(selectedConnection.id, {
                  source: e.target.value,
                })
              }
              className={INPUT_CLASS}
            >
              {components.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Target Component
            </label>
            <select
              value={selectedConnection.target}
              onChange={(e) =>
                onUpdateConnection(selectedConnection.id, {
                  target: e.target.value,
                })
              }
              className={INPUT_CLASS}
            >
              {components.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Relationship Type
            </label>
            <input
              type="text"
              value={selectedConnection.relationship}
              onChange={(e) =>
                onUpdateConnection(selectedConnection.id, {
                  relationship: e.target.value,
                })
              }
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Detection Status
            </label>
            <select
              value={selectedConnection.status}
              onChange={(e) =>
                onUpdateConnection(selectedConnection.id, {
                  status: e.target.value as ConnectionStatus,
                })
              }
              className={INPUT_CLASS}
            >
              <option value="detected">detected (solid line)</option>
              <option value="inferred">inferred (dashed line)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Description
            </label>
            <textarea
              rows={2}
              value={selectedConnection.description}
              onChange={(e) =>
                onUpdateConnection(selectedConnection.id, {
                  description: e.target.value,
                })
              }
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-charcoal">
              Visual Evidence / Rationale
            </label>
            <textarea
              rows={2}
              value={selectedConnection.evidence}
              onChange={(e) =>
                onUpdateConnection(selectedConnection.id, {
                  evidence: e.target.value,
                })
              }
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onDeleteConnection(selectedConnection.id)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-tangerine/40 bg-canvas-white px-3 py-2 text-[13px] font-medium text-tangerine hover:bg-[#fff7ed]"
            >
              <Trash className="h-3.5 w-3.5" />
              Delete Connection
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-ash bg-canvas-white p-4 md:w-[350px]">
      <div className="border-b border-ash pb-3">
        <h2 className="text-[15px] font-semibold text-charcoal">
          Model Inspector
        </h2>
        <p className="mt-0.5 text-[12px] text-fog">
          Select a node or edge to edit, or drag between node handles to connect.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setShowAddComponent((v) => !v);
            setShowAddConnection(false);
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-ash bg-canvas-white px-3 py-2 text-[12px] font-medium text-charcoal hover:bg-paper-mist"
        >
          <Plus className="h-3.5 w-3.5 text-electric-blue" />
          Add Component
        </button>
        <button
          type="button"
          disabled={components.length < 2}
          onClick={() => {
            setShowAddConnection((v) => !v);
            setShowAddComponent(false);
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-ash bg-canvas-white px-3 py-2 text-[12px] font-medium text-charcoal hover:bg-paper-mist disabled:opacity-40"
        >
          <LinkSimple className="h-3.5 w-3.5 text-electric-blue" />
          Add Connection
        </button>
      </div>

      {showAddComponent && (
        <form
          onSubmit={handleCreateComponent}
          className="mt-3 space-y-2.5 rounded-[12px] border border-ash bg-muted-alt p-3"
        >
          <div className="text-[12px] font-semibold text-charcoal">
            New Component
          </div>
          <input
            type="text"
            required
            placeholder="Component name (e.g. Billing Worker)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className={INPUT_CLASS}
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as ComponentType)}
            className={INPUT_CLASS}
          >
            {COMPONENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {COMPONENT_CATEGORY_META[t].label}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Technology (optional, e.g. Celery)"
            value={newTech}
            onChange={(e) => setNewTech(e.target.value)}
            className={`${INPUT_CLASS} font-mono`}
          />
          <input
            type="text"
            placeholder="Short description"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            className={INPUT_CLASS}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddComponent(false)}
              className="rounded-[8px] border border-ash bg-canvas-white px-3 py-1.5 text-[12px] text-steel"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-[8px] bg-primary-action-fill px-3 py-1.5 text-[12px] font-medium text-canvas-white"
            >
              Add
            </button>
          </div>
        </form>
      )}

      {showAddConnection && components.length >= 2 && (
        <form
          onSubmit={handleCreateConnection}
          className="mt-3 space-y-2.5 rounded-[12px] border border-ash bg-muted-alt p-3"
        >
          <div className="text-[12px] font-semibold text-charcoal">
            New Connection
          </div>
          <select
            value={connSource || components[0].id}
            onChange={(e) => setConnSource(e.target.value)}
            className={INPUT_CLASS}
          >
            {components.map((c) => (
              <option key={c.id} value={c.id}>
                From: {c.name}
              </option>
            ))}
          </select>
          <select
            value={connTarget || components[1].id}
            onChange={(e) => setConnTarget(e.target.value)}
            className={INPUT_CLASS}
          >
            {components.map((c) => (
              <option key={c.id} value={c.id}>
                To: {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Relationship (e.g. database_query)"
            value={connRel}
            onChange={(e) => setConnRel(e.target.value)}
            className={`${INPUT_CLASS} font-mono`}
          />
          <select
            value={connStatus}
            onChange={(e) => setConnStatus(e.target.value as ConnectionStatus)}
            className={INPUT_CLASS}
          >
            <option value="detected">detected (solid)</option>
            <option value="inferred">inferred (dashed)</option>
          </select>
          <input
            type="text"
            placeholder="Description"
            value={connDesc}
            onChange={(e) => setConnDesc(e.target.value)}
            className={INPUT_CLASS}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddConnection(false)}
              className="rounded-[8px] border border-ash bg-canvas-white px-3 py-1.5 text-[12px] text-steel"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-[8px] bg-primary-action-fill px-3 py-1.5 text-[12px] font-medium text-canvas-white"
            >
              Connect
            </button>
          </div>
        </form>
      )}

      {/* Warnings & Review Queue */}
      {warnings.length > 0 && (
        <div className="mt-4 rounded-[12px] border border-ash bg-paper-mist p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-charcoal">
            <Warning className="h-3.5 w-3.5 text-tangerine" weight="duotone" />
            Analysis Notices
          </div>
          <ul className="space-y-1 text-[12px] text-steel">
            {warnings.map((w, i) => (
              <li key={i}>• {w}</li>
            ))}
          </ul>
        </div>
      )}

      {(lowConfidenceComponents.length > 0 ||
        lowConfidenceConnections.length > 0) && (
        <div className="mt-4">
          <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-fog">
            Needs Review (&lt; 70%)
          </h3>
          <div className="space-y-1.5">
            {lowConfidenceComponents.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectComponent(c.id)}
                className="flex w-full items-center justify-between rounded-[8px] border border-tangerine/40 bg-[#fff7ed]/60 px-2.5 py-2 text-left hover:bg-[#fff7ed]"
              >
                <span className="truncate text-[12px] font-medium text-charcoal">
                  {c.name}
                </span>
                <span className="font-mono text-[11px] text-tangerine">
                  {Math.round(c.confidence * 100)}%
                </span>
              </button>
            ))}
            {lowConfidenceConnections.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => onSelectConnection(e.id)}
                className="flex w-full items-center justify-between rounded-[8px] border border-tangerine/40 bg-[#fff7ed]/60 px-2.5 py-2 text-left hover:bg-[#fff7ed]"
              >
                <span className="truncate font-mono text-[12px] text-charcoal">
                  {e.relationship}
                </span>
                <span className="font-mono text-[11px] text-tangerine">
                  {Math.round(e.confidence * 100)}%
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Component Directory */}
      <div className="mt-5">
        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-fog">
          Components ({components.length})
        </h3>
        <div className="space-y-1.5">
          {components.map((c) => {
            const meta = COMPONENT_CATEGORY_META[c.type];
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectComponent(c.id)}
                className="flex w-full items-center justify-between rounded-[8px] border border-ash bg-canvas-white px-2.5 py-2 text-left transition-colors hover:bg-paper-mist"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-[13px] font-medium text-charcoal">
                    {c.name}
                  </div>
                  <div className="truncate font-mono text-[11px] text-fog">
                    {c.technology || meta.label}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-[5px] px-2 py-0.5 text-[10px] font-medium ${meta.pillBgClass} ${meta.pillTextClass}`}
                >
                  {meta.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
