export const LOW_CONFIDENCE_THRESHOLD = 0.7;

export type ComponentType =
  | "frontend"
  | "backend"
  | "database"
  | "cache"
  | "message_queue"
  | "external_service"
  | "authentication_service"
  | "api_gateway"
  | "storage"
  | "worker";

export type ConnectionStatus = "detected" | "inferred";

export interface ArchComponent {
  id: string;
  name: string;
  type: ComponentType;
  technology: string | null;
  description: string;
  confidence: number;
}

export interface ArchConnection {
  id: string;
  source: string;
  target: string;
  relationship: string;
  description: string;
  confidence: number;
  evidence: string;
  status: ConnectionStatus;
}

export interface ArchitectureMetadata {
  model: string;
  processing_status: string;
  warnings?: string[];
  low_confidence_ids?: string[];
  preprocessing?: Record<string, unknown>;
}

export interface ArchitectureModel {
  architecture_name: string;
  components: ArchComponent[];
  connections: ArchConnection[];
  metadata: ArchitectureMetadata;
}

export interface AnalyzeResponse {
  success: boolean;
  data?: ArchitectureModel | null;
  error?: string | null;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface ChatSuggestionPatch {
  summary: string;
  add_components: ArchComponent[];
  add_connections: ArchConnection[];
}

export interface ChatResponse {
  success: boolean;
  reply?: string | null;
  suggestion?: ChatSuggestionPatch | null;
  error?: string | null;
}

export interface CategoryMeta {
  label: string;
  accentHex: string;
  pillBgClass: string;
  pillTextClass: string;
}

export const COMPONENT_TYPES: ComponentType[] = [
  "frontend",
  "api_gateway",
  "authentication_service",
  "backend",
  "worker",
  "message_queue",
  "cache",
  "database",
  "storage",
  "external_service",
];

/**
 * Single-accent category styling aligned with the Dub light-editorial palette.
 * Each category uses at most one restrained accent against white/hairline borders.
 */
export const COMPONENT_CATEGORY_META: Record<ComponentType, CategoryMeta> = {
  frontend: {
    label: "Frontend",
    accentHex: "#2563eb",
    pillBgClass: "bg-[#eff6ff]",
    pillTextClass: "text-[#2563eb]",
  },
  backend: {
    label: "Backend",
    accentHex: "#171717",
    pillBgClass: "bg-[#f5f5f5]",
    pillTextClass: "text-[#171717]",
  },
  database: {
    label: "Database",
    accentHex: "#16a34a",
    pillBgClass: "bg-[#dcfce7]",
    pillTextClass: "text-[#16a34a]",
  },
  cache: {
    label: "Cache",
    accentHex: "#ea580c",
    pillBgClass: "bg-[#ffedd5]",
    pillTextClass: "text-[#ea580c]",
  },
  message_queue: {
    label: "Message Queue",
    accentHex: "#7c3aed",
    pillBgClass: "bg-[#f3e8ff]",
    pillTextClass: "text-[#7c3aed]",
  },
  external_service: {
    label: "External Service",
    accentHex: "#525252",
    pillBgClass: "bg-[#f5f5f5]",
    pillTextClass: "text-[#525252]",
  },
  authentication_service: {
    label: "Auth Service",
    accentHex: "#1e40af",
    pillBgClass: "bg-[#dbeafe]",
    pillTextClass: "text-[#1e40af]",
  },
  api_gateway: {
    label: "API Gateway",
    accentHex: "#2563eb",
    pillBgClass: "bg-[#eff6ff]",
    pillTextClass: "text-[#2563eb]",
  },
  storage: {
    label: "Storage",
    accentHex: "#16a34a",
    pillBgClass: "bg-[#dcfce7]",
    pillTextClass: "text-[#16a34a]",
  },
  worker: {
    label: "Worker",
    accentHex: "#7c3aed",
    pillBgClass: "bg-[#f3e8ff]",
    pillTextClass: "text-[#7c3aed]",
  },
};
