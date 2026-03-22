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

export interface Subtask {
  name: string;
  description?: string;
}

export interface Task {
  name: string;
  type?: string;
  description?: string;
  estimate?: string;
  subtasks?: Subtask[];
}

export interface Milestone {
  name: string;
  description?: string;
  tasks: Task[];
}

export interface TaskBreakdown {
  feature: string;
  summary?: string;
  milestones: Milestone[];
}


