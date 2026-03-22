// ─── Agent Types ─────────────────────────────────────────────────────────────

export type AgentName = "chunker" | "analyzer" | "planner" | "validator";

export interface AgentResult {
  success: boolean;
  outputPath: string;
  output?: unknown; // Parsed JSON if successful
  error?: string;
  durationMs: number;
}

// ─── Intermediate Output Types (internal to pipeline) ────────────────────────

export interface ChunkerOutput {
  feature: string;
  screens: Array<{
    name: string;
    description: string;
    frameIds: string[];
    states: string[]; // e.g., ["default", "hover", "expanded"]
    sharedElements: string[]; // e.g., ["header", "sidebar"]
  }>;
}

export interface AnalyzerOutput {
  feature: string;
  screens: Array<{
    name: string;
    sections: string[]; // Logical sections in this screen
    components: string[]; // UI components identified
    interactions: string[]; // User interactions
    dataElements: string[]; // Data display elements
  }>;
}

// Planner/Validator use TaskBreakdown from main types.ts
