# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a CLI tool that extracts Figma design data and produces structured task breakdowns. It fetches frames from a Figma file, cleans the data into a lean JSON format, and outputs a prompt ready for Claude Code to analyze.

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Run the CLI (interactive prompts)
npm run build        # Compile TypeScript to dist/
npm start            # Same as dev
```

## Architecture

The tool follows a simple pipeline:

1. **CLI entry** (`src/index.ts`) - Prompts for Figma URL (must include `node-id` param) and feature name
2. **Figma API** (`src/figma.ts`) - Parses URL to extract fileKey and nodeId, fetches the specific node. If SECTION, collects child frames; if FRAME, uses it directly
3. **Extractor** (`src/extractor.ts`) - Cleans raw Figma JSON by filtering relevant node types, limiting depth to 8, and collapsing repeated elements (>3 identical names become "Name (×N)")
4. **Claude Code** - Runs in print mode (`-p`) with `--output-format stream-json` for real-time streaming. Auto-approves Read tool via `--allowedTools`
5. **UI Generator** (`src/ui.ts`) - Parses JSON output, generates static HTML with embedded CSS, opens in browser

### Key Design Decisions

- **Direct node fetch**: URL must include a `node-id` param (right-click frame/section in Figma → Copy link). No full file fetch or selection UI.
- **SECTION handling**: If the target node is a SECTION, all FRAME children are fetched; if it's a FRAME, only that frame is used
- **Node filtering**: Only keeps semantically meaningful types (FRAME, GROUP, COMPONENT, TEXT, etc.); skips purely visual nodes (VECTOR, RECTANGLE, etc.)
- **Collapse logic**: Deduplicates repeated child names to reduce output size
- **Claude Code integration**: Uses print mode with streaming JSON for programmatic control. Parses `stream-json` events to display text output in real-time. Uses CLI auth (no separate API key)

### Type System

- `FigmaNode`, `FigmaFrame` - Raw API response types
- `ExtractedElement`, `ExtractedFrame` - Cleaned output types
- `TaskBreakdown`, `Milestone`, `Task`, `Subtask` - Task breakdown structure for UI generation

## Task Breakdown Output

The `prompts/system.md` file defines the task taxonomy schema that Claude Code should follow when analyzing `output/extracted.json`. The output schema expects milestones containing tasks with types (Frontend/Backend/API/Integration/QA) and estimates (XS/S/M/L/XL).
