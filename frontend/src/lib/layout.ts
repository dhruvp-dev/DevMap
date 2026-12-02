import dagre from "@dagrejs/dagre";
import { Edge, MarkerType, Node, Position } from "@xyflow/react";

import {
  ArchComponent,
  ArchConnection,
  LOW_CONFIDENCE_THRESHOLD,
} from "@/types/architecture";

export type LayoutDirection = "LR" | "TB";

export interface ComponentNodeData extends Record<string, unknown> {
  component: ArchComponent;
  isLowConfidence: boolean;
}

const NODE_WIDTH = 244;
const NODE_HEIGHT = 108;

export function buildFlowEdge(
  connection: ArchConnection,
  isSelected = false
): Edge<{ connection: ArchConnection }> {
  const isInferred = connection.status === "inferred";
  const isLowConfidence = connection.confidence < LOW_CONFIDENCE_THRESHOLD;
  const strokeColor = isSelected
    ? "#2563eb"
    : isInferred
      ? "#737373"
      : "#262626";

  return {
    id: connection.id,
    source: connection.source,
    target: connection.target,
    type: "smoothstep",
    animated: false,
    label: isLowConfidence
      ? `${connection.relationship} (!)`
      : connection.relationship,
    data: { connection },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: strokeColor,
      width: 16,
      height: 16,
    },
    style: {
      stroke: strokeColor,
      strokeWidth: isSelected ? 2 : 1.5,
      strokeDasharray: isInferred ? "6 4" : undefined,
    },
    labelStyle: {
      fontSize: 11,
      fontWeight: 500,
      fill: isInferred ? "#525252" : "#171717",
      fontFamily: "var(--font-jetbrains-mono), monospace",
      letterSpacing: "-0.025em",
    },
    labelBgStyle: {
      fill: isLowConfidence ? "#fff7ed" : "#ffffff",
      fillOpacity: 0.96,
      stroke: isLowConfidence ? "#ea580c" : "#e5e5e5",
      strokeWidth: 1,
    },
    labelBgPadding: [6, 3] as [number, number],
    labelBgBorderRadius: 5,
  };
}

export function layoutArchitectureGraph(
  components: ArchComponent[],
  connections: ArchConnection[],
  direction: LayoutDirection = "LR",
  existingPositions?: Map<string, { x: number; y: number }>
): { nodes: Node<ComponentNodeData>[]; edges: Edge<{ connection: ArchConnection }>[] } {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: direction,
    nodesep: 52,
    ranksep: 92,
    marginx: 32,
    marginy: 32,
  });

  for (const component of components) {
    graph.setNode(component.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }

  const componentIds = new Set(components.map((c) => c.id));
  for (const conn of connections) {
    if (componentIds.has(conn.source) && componentIds.has(conn.target)) {
      graph.setEdge(conn.source, conn.target);
    }
  }

  dagre.layout(graph);

  const isHorizontal = direction === "LR";

  const nodes: Node<ComponentNodeData>[] = components.map((component) => {
    const dagrePos = graph.node(component.id);
    const savedPos = existingPositions?.get(component.id);
    const position = savedPos ?? {
      x: (dagrePos?.x ?? 0) - NODE_WIDTH / 2,
      y: (dagrePos?.y ?? 0) - NODE_HEIGHT / 2,
    };

    return {
      id: component.id,
      type: "componentNode",
      position,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      data: {
        component,
        isLowConfidence: component.confidence < LOW_CONFIDENCE_THRESHOLD,
      },
    };
  });

  const edges = connections
    .filter((conn) => componentIds.has(conn.source) && componentIds.has(conn.target))
    .map((conn) => buildFlowEdge(conn));

  return { nodes, edges };
}
