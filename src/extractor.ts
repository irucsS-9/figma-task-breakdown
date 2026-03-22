import { ExtractedElement, ExtractedFrame, FigmaFrame, FigmaNode } from "./types";

// Node types we care about for task generation
const RELEVANT_TYPES = new Set([
  "FRAME",
  "GROUP",
  "COMPONENT",
  "COMPONENT_SET",
  "INSTANCE",
  "TEXT",
  "SECTION",
]);

// Node types we always skip (purely visual, no semantic value)
const SKIP_TYPES = new Set([
  "VECTOR",
  "BOOLEAN_OPERATION",
  "STAR",
  "LINE",
  "ELLIPSE",
  "POLYGON",
  "RECTANGLE",
]);

// Recursively extract meaningful data from a Figma node tree
function extractNode(node: FigmaNode, depth: number = 0): ExtractedElement | null {
  if (SKIP_TYPES.has(node.type)) return null;

  // Max depth to avoid runaway nesting
  if (depth > 8) return null;

  const element: ExtractedElement = {
    name: node.name,
    type: node.type,
  };

  // Capture text content
  if (node.type === "TEXT" && node.characters) {
    element.text = node.characters.trim();
    // Skip text nodes that are just noise (single chars, icons, etc.)
    if (element.text.length <= 1) return null;
  }

  // Recurse into children
  if (node.children && node.children.length > 0) {
    const children: ExtractedElement[] = [];
    for (const child of node.children) {
      const extracted = extractNode(child, depth + 1);
      if (extracted) children.push(extracted);
    }
    if (children.length > 0) {
      element.children = children;
    }
  }

  // Skip empty non-text nodes with no children
  if (node.type !== "TEXT" && !element.children?.length) {
    // Still keep named components/frames as they hint at UI elements
    if (!RELEVANT_TYPES.has(node.type)) return null;
  }

  return element;
}

// Deduplicate repeated child names (e.g. 50x "List Item" → "List Item (×50)")
function collapseRepeated(elements: ExtractedElement[]): ExtractedElement[] {
  const counts: Map<string, number> = new Map();
  for (const el of elements) {
    counts.set(el.name, (counts.get(el.name) ?? 0) + 1);
  }

  const seen: Set<string> = new Set();
  const result: ExtractedElement[] = [];

  for (const el of elements) {
    const count = counts.get(el.name) ?? 1;
    if (count > 3 && seen.has(el.name)) continue; // collapse repeats > 3
    seen.add(el.name);

    if (count > 3 && !seen.has(el.name + "_annotated")) {
      seen.add(el.name + "_annotated");
      result.push({ ...el, name: `${el.name} (×${count})` });
    } else {
      result.push(el);
    }
  }

  return result;
}

// Main export: convert raw Figma nodes into clean ExtractedFrames
export function extractFrames(
  framesMeta: FigmaFrame[],
  rawNodes: Record<string, FigmaNode>
): ExtractedFrame[] {
  const extracted: ExtractedFrame[] = [];

  for (const frameMeta of framesMeta) {
    const rawNode = rawNodes[frameMeta.id];
    if (!rawNode) continue;

    const elements: ExtractedElement[] = [];

    for (const child of rawNode.children ?? []) {
      const el = extractNode(child, 0);
      if (el) elements.push(el);
    }

    extracted.push({
      id: frameMeta.id,
      name: frameMeta.name,
      pageName: frameMeta.pageName,
      elements: collapseRepeated(elements),
    });
  }

  return extracted;
}
