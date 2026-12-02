import { ArchitectureModel, LOW_CONFIDENCE_THRESHOLD } from "@/types/architecture";

export function buildExportPayload(
  model: ArchitectureModel,
  hasManualEdits: boolean
): ArchitectureModel {
  const lowConfidenceIds = [
    ...model.components
      .filter((c) => c.confidence < LOW_CONFIDENCE_THRESHOLD)
      .map((c) => c.id),
    ...model.connections
      .filter((e) => e.confidence < LOW_CONFIDENCE_THRESHOLD)
      .map((e) => e.id),
  ];

  return {
    architecture_name: model.architecture_name.trim() || "Untitled Architecture",
    components: model.components,
    connections: model.connections,
    metadata: {
      ...model.metadata,
      processing_status: hasManualEdits
        ? "reviewed"
        : model.metadata.processing_status,
      low_confidence_ids: lowConfidenceIds,
    },
  };
}

export function downloadArchitectureJson(
  model: ArchitectureModel,
  hasManualEdits: boolean
): void {
  const payload = buildExportPayload(model, hasManualEdits);
  const slug = payload.architecture_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const filename = `${slug || "architecture"}-devmap.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
