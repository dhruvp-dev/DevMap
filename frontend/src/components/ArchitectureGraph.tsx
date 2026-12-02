"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Connection,
  Controls,
  Edge,
  EdgeChange,
  MiniMap,
  Node,
  NodeChange,
  ReactFlow,
  applyEdgeChanges,
  applyNodeChanges,
} from "@xyflow/react";

import { ComponentNode } from "@/components/ComponentNode";
import {
  ComponentNodeData,
  LayoutDirection,
  buildFlowEdge,
  layoutArchitectureGraph,
} from "@/lib/layout";
import { ArchComponent, ArchConnection } from "@/types/architecture";

const NODE_TYPES = {
  componentNode: ComponentNode,
};

interface ArchitectureGraphProps {
  components: ArchComponent[];
  connections: ArchConnection[];
  layoutDirection: LayoutDirection;
  layoutVersion: number;
  selectedComponentId: string | null;
  selectedConnectionId: string | null;
  onSelectComponent: (id: string | null) => void;
  onSelectConnection: (id: string | null) => void;
  onCreateConnection: (source: string, target: string) => void;
  onDeleteComponent: (id: string) => void;
  onDeleteConnection: (id: string) => void;
}

export function ArchitectureGraph({
  components,
  connections,
  layoutDirection,
  layoutVersion,
  selectedComponentId,
  selectedConnectionId,
  onSelectComponent,
  onSelectConnection,
  onCreateConnection,
  onDeleteComponent,
  onDeleteConnection,
}: ArchitectureGraphProps) {
  const [nodes, setNodes] = useState<Node<ComponentNodeData>[]>([]);
  const [edges, setEdges] = useState<Edge<{ connection: ArchConnection }>[]>([]);
  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(
    () => new Map()
  );

  // Reset saved positions whenever user explicitly requests a fresh layout or direction change.
  useEffect(() => {
    setPositions(new Map());
  }, [layoutDirection, layoutVersion]);

  useEffect(() => {
    const { nodes: laidOutNodes, edges: builtEdges } = layoutArchitectureGraph(
      components,
      connections,
      layoutDirection,
      positions.size > 0 ? positions : undefined
    );

    setNodes(
      laidOutNodes.map((n) => ({
        ...n,
        selected: n.id === selectedComponentId,
      }))
    );
    setEdges(
      builtEdges.map((e) => ({
        ...buildFlowEdge(
          (e.data as { connection: ArchConnection }).connection,
          e.id === selectedConnectionId
        ),
        selected: e.id === selectedConnectionId,
      }))
    );
  }, [
    components,
    connections,
    layoutDirection,
    layoutVersion,
    positions,
    selectedComponentId,
    selectedConnectionId,
  ]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<Node<ComponentNodeData>>[]) => {
      setNodes((current) => {
        const updated = applyNodeChanges(changes, current);
        const hasPositionChange = changes.some((c) => c.type === "position");
        if (hasPositionChange) {
          setPositions((prev) => {
            const next = new Map(prev);
            for (const node of updated) {
              next.set(node.id, node.position);
            }
            return next;
          });
        }
        return updated;
      });
    },
    []
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange<Edge<{ connection: ArchConnection }>>[]) => {
      setEdges((current) => applyEdgeChanges(changes, current));
    },
    []
  );

  const handleConnect = useCallback(
    (params: Connection) => {
      if (params.source && params.target && params.source !== params.target) {
        onCreateConnection(params.source, params.target);
      }
    },
    [onCreateConnection]
  );

  const handleNodesDelete = useCallback(
    (deleted: Node[]) => {
      for (const node of deleted) {
        onDeleteComponent(node.id);
      }
    },
    [onDeleteComponent]
  );

  const handleEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      for (const edge of deleted) {
        onDeleteConnection(edge.id);
      }
    },
    [onDeleteConnection]
  );

  return (
    <div className="relative h-full w-full bg-canvas-white">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={handleConnect}
        onNodesDelete={handleNodesDelete}
        onEdgesDelete={handleEdgesDelete}
        onNodeClick={(_event, node) => {
          onSelectConnection(null);
          onSelectComponent(node.id);
        }}
        onEdgeClick={(_event, edge) => {
          onSelectComponent(null);
          onSelectConnection(edge.id);
        }}
        onPaneClick={() => {
          onSelectComponent(null);
          onSelectConnection(null);
        }}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        deleteKeyCode={["Backspace", "Delete"]}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="#d4d4d4"
        />
        <Controls position="bottom-left" />
        <MiniMap
          position="bottom-right"
          nodeStrokeWidth={2}
          maskColor="rgba(245, 245, 245, 0.7)"
        />
      </ReactFlow>

      {/* Compact legend pill */}
      <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap items-center gap-3 rounded-full border border-ash bg-canvas-white/95 px-3.5 py-1.5 text-[11px] text-steel backdrop-blur-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[2px] w-4 bg-graphite" />
          Detected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-fog" />
          Inferred
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-tangerine" />
          Confidence &lt; 70%
        </span>
      </div>
    </div>
  );
}
