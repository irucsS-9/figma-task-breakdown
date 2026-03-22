// ─── Figma API Types ──────────────────────────────────────────────────────────

export interface FigmaNode {
  id: string;
  name: string;
  type: string;
  children?: FigmaNode[];
  characters?: string;         // text content
  componentId?: string;
  description?: string;
}

export interface FigmaFrame {
  id: string;
  name: string;
  pageId: string;
  pageName: string;
}

// ─── Extracted / Cleaned Types ────────────────────────────────────────────────

export interface ExtractedElement {
  name: string;
  type: string;
  text?: string;
  children?: ExtractedElement[];
}

export interface ExtractedFrame {
  id: string;
  name: string;
  pageName: string;
  elements: ExtractedElement[];
}

// ─── Task Breakdown Types ────────────────────────────────────────────────────

export interface Task {
  name: string;
  description: string;
}

export interface Milestone {
  name: string;
  description: string;
  tasks: Task[];
}

export interface TaskBreakdown {
  project: string;
  summary: string;
  milestones: Milestone[];
}


