"use client";

import { Handle, NodeProps, Position } from "@xyflow/react";

import { CATEGORY_ICONS, Warning } from "@/components/Icons";
import { ComponentNodeData } from "@/lib/layout";
import { COMPONENT_CATEGORY_META } from "@/types/architecture";

export function ComponentNode({ data, selected }: NodeProps) {
  const { component, isLowConfidence } = data as ComponentNodeData;
  const meta = COMPONENT_CATEGORY_META[component.type];
  const Icon = CATEGORY_ICONS[component.type];
  const pct = Math.round(component.confidence * 100);

  return (
    <div
      className={`w-[244px] rounded-[10px] bg-canvas-white px-3 py-2.5 transition-all ${
        selected
          ? "border border-electric-blue ring-2 ring-electric-blue/15"
          : isLowConfidence
            ? "border border-tangerine/70 hover:border-tangerine"
            : "border border-ash hover:border-smoke"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border !border-canvas-white !bg-silver hover:!bg-electric-blue"
      />
      <Handle
        type="target"
        position={Position.Top}
        id="top-target"
        className="!h-2 !w-2 !border !border-canvas-white !bg-silver hover:!bg-electric-blue"
      />

      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 text-[11px] font-medium ${meta.pillBgClass} ${meta.pillTextClass}`}
        >
          <Icon className="h-3.5 w-3.5" weight="duotone" />
          {meta.label}
        </span>

        <span
          title={`Confidence: ${pct}%`}
          className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 font-mono text-[11px] font-medium ${
            isLowConfidence
              ? "bg-[#fff7ed] text-tangerine"
              : "bg-soft-mint text-vivid-green"
          }`}
        >
          {isLowConfidence && <Warning className="h-3 w-3" weight="fill" />}
          {pct}%
        </span>
      </div>

      <div className="truncate text-[14px] font-semibold leading-snug text-charcoal">
        {component.name}
      </div>

      <div className="mt-1 flex items-center justify-between gap-2">
        {component.technology ? (
          <span className="truncate rounded-[5px] border border-ash bg-paper-mist px-1.5 py-0.5 font-mono text-[11px] text-graphite">
            {component.technology}
          </span>
        ) : (
          <span className="truncate text-[11px] text-fog">
            {component.description}
          </span>
        )}
        <span className="shrink-0 font-mono text-[10px] text-silver">
          {component.id}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border !border-canvas-white !bg-silver hover:!bg-electric-blue"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom-source"
        className="!h-2 !w-2 !border !border-canvas-white !bg-silver hover:!bg-electric-blue"
      />
    </div>
  );
}
