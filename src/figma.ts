import axios from "axios";
import { FigmaFrame, FigmaNode } from "./types";

const FIGMA_BASE_URL = "https://api.figma.com/v1";

function getHeaders(): Record<string, string> {
  const token = process.env.FIGMA_API_TOKEN;
  if (!token) throw new Error("FIGMA_API_TOKEN is not set in .env");
  return { "X-Figma-Token": token };
}

export interface ParsedFigmaUrl {
  fileKey: string;
  nodeId: string;
}

// Extract file key and node ID from a Figma URL
export function parseFigmaUrl(input: string): ParsedFigmaUrl {
  // Extract file key: https://www.figma.com/file/XXXX/name or /design/XXXX/name
  const fileMatch = input.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
  if (!fileMatch) {
    throw new Error("Invalid Figma URL. Expected format: https://www.figma.com/design/XXXX/...");
  }
  const fileKey = fileMatch[1];

  // Extract node-id param (supports both 123-456 and 123:456 formats)
  const nodeMatch = input.match(/node-id=([^&]+)/);
  if (!nodeMatch) {
    throw new Error(
      "URL must include a node-id parameter. Right-click a frame or section in Figma → Copy link, then paste that URL."
    );
  }
  // Convert dash separator to colon (API expects colon format)
  const nodeId = decodeURIComponent(nodeMatch[1]).replace("-", ":");

  return { fileKey, nodeId };
}

export interface FetchResult {
  frames: FigmaFrame[];
  rawNodes: Record<string, FigmaNode>;
  nodeName: string;
}

// Fetch a specific node and its children, handling both SECTION and FRAME types
export async function fetchNodeWithChildren(
  fileKey: string,
  nodeId: string
): Promise<FetchResult> {
  // First fetch the target node to determine its type
  const url = `${FIGMA_BASE_URL}/files/${fileKey}/nodes?ids=${encodeURIComponent(nodeId)}`;
  const response = await axios.get(url, { headers: getHeaders() });

  const nodeData = response.data.nodes[nodeId];
  if (!nodeData) {
    throw new Error(
      "Node not found. Make sure your Figma token has access to this file."
    );
  }

  const rootNode: FigmaNode = nodeData.document;
  const nodeName = rootNode.name;

  let frames: FigmaFrame[];
  let rawNodes: Record<string, FigmaNode>;

  if (rootNode.type === "SECTION") {
    // For SECTION: collect all FRAME children and fetch their full data
    const frameChildren = (rootNode.children ?? []).filter(
      (n) => n.type === "FRAME" || n.type === "COMPONENT"
    );

    if (frameChildren.length === 0) {
      throw new Error("Section contains no frames or components.");
    }

    frames = frameChildren.map((n) => ({
      id: n.id,
      name: n.name,
      pageId: "", // Not needed for extraction
      pageName: rootNode.name, // Use section name as context
    }));

    // Fetch full data for all frame children
    const frameIds = frameChildren.map((n) => n.id).join(",");
    const framesUrl = `${FIGMA_BASE_URL}/files/${fileKey}/nodes?ids=${encodeURIComponent(frameIds)}`;
    const framesResponse = await axios.get(framesUrl, { headers: getHeaders() });

    rawNodes = {};
    for (const [id, value] of Object.entries(framesResponse.data.nodes)) {
      rawNodes[id] = (value as { document: FigmaNode }).document;
    }
  } else if (rootNode.type === "FRAME" || rootNode.type === "COMPONENT") {
    // For FRAME/COMPONENT: use it directly
    frames = [
      {
        id: rootNode.id,
        name: rootNode.name,
        pageId: "",
        pageName: "",
      },
    ];
    rawNodes = { [rootNode.id]: rootNode };
  } else {
    throw new Error(
      `Expected a FRAME or SECTION node, but got ${rootNode.type}. Copy the link to a specific frame or section.`
    );
  }

  return { frames, rawNodes, nodeName };
}
