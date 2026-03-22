# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a CLI tool that extracts Figma design data and produces structured task breakdowns using a multi-agent pipeline. It fetches frames from a Figma file, cleans the data into lean JSON, and runs a 4-agent pipeline to generate task breakdowns.

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Run the CLI (interactive prompts)
npm run build        # Compile TypeScript to dist/
npm start            # Same as dev
npm run ui           # Generate HTML from existing breakdown.json
```

## Architecture

The tool follows a two-phase pipeline:

### Phase 1: Figma Extraction

1. **CLI entry** (`src/index.ts`) - Prompts for Figma URL (must include `node-id` param) and feature name
2. **Figma API** (`src/figma.ts`) - Parses URL to extract fileKey and nodeId, fetches the specific node. If SECTION, collects child frames; if FRAME, uses it directly
3. **Extractor** (`src/extractor.ts`) - Cleans raw Figma JSON by filtering relevant node types, limiting depth to 8, and collapsing repeated elements (>3 identical names become "Name (×N)")

Output: `output/extracted.json`

### Phase 2: Agent Pipeline

Located in `src/agents/`, the pipeline orchestrates 4 specialized Claude Code agents:

```
Chunker → Analyzer → Planner ←→ Validator
                        ↑______________|
                        (retry loop)
```

#### Agent 1: Chunker (`chunker.json`)
- **Purpose**: Groups Figma frames by logical screen
- **Input**: `output/extracted.json`
- **Output**: Screen groupings with states and shared elements
- **Timeout**: 3 minutes

#### Agent 2: Analyzer (`analyzer.json`)
- **Purpose**: Identifies UI patterns, interactions, and data elements
- **Input**: `output/chunker.json` + `output/extracted.json`
- **Output**: Per-screen analysis (sections, components, interactions, data elements)
- **Timeout**: 3 minutes

#### Agent 3: Planner (`planner.json`)
- **Purpose**: Creates task breakdown following taxonomy rules from `prompts/system.md`
- **Input**: `output/analyzer.json`
- **Output**: Full task breakdown with milestones and tasks
- **Timeout**: 5 minutes
- **Retry**: Up to 3 attempts with validation error feedback

#### Agent 4: Validator (`breakdown.json`)
- **Purpose**: Validates and fixes task breakdown against taxonomy rules
- **Input**: `output/planner.json`
- **Output**: Final corrected breakdown
- **Timeout**: 3 minutes

### Phase 3: UI Generation

**UI Generator** (`src/ui.ts`) - Parses breakdown JSON, generates static HTML with embedded CSS, opens in browser

## Key Files

```
src/
├── index.ts           # CLI entry point
├── figma.ts           # Figma API client
├── extractor.ts       # JSON cleaning/filtering
├── ui.ts              # HTML generation
├── types.ts           # Shared type definitions
└── agents/
    ├── index.ts       # Pipeline orchestrator (runPipeline)
    ├── executor.ts    # Claude Code CLI wrapper
    ├── prompts.ts     # Agent prompt templates
    ├── schema.ts      # JSON validation & extraction
    └── types.ts       # Agent-specific types

output/
├── extracted.json     # Cleaned Figma data
├── chunker.json       # Screen groupings
├── analyzer.json      # UI pattern analysis
├── planner.json       # Initial task breakdown
├── breakdown.json     # Final validated breakdown
└── breakdown.html     # Generated UI

prompts/
└── system.md          # Task taxonomy rules
```

## Key Design Decisions

- **Direct node fetch**: URL must include a `node-id` param (right-click frame/section in Figma → Copy link). No full file fetch or selection UI.
- **SECTION handling**: If the target node is a SECTION, all FRAME children are fetched; if it's a FRAME, only that frame is used
- **Node filtering**: Only keeps semantically meaningful types (FRAME, GROUP, COMPONENT, TEXT, etc.); skips purely visual nodes (VECTOR, RECTANGLE, etc.)
- **Collapse logic**: Deduplicates repeated child names to reduce output size
- **Claude Code integration**: Uses print mode (`-p`) with stdin for prompts. Auto-approves Read/Write/Glob tools via `--allowedTools`. Uses CLI auth (no separate API key).
- **Retry loop**: Planner validates output against schema; on failure, retries with error feedback up to 3 times
- **Best-effort fallback**: If planner fails all retries, uses last output if parseable

## Type System

- `FigmaNode`, `FigmaFrame` - Raw Figma API response types
- `ExtractedElement`, `ExtractedFrame` - Cleaned output types
- `ChunkerOutput`, `AnalyzerOutput` - Intermediate agent output types
- `TaskBreakdown`, `Milestone`, `Task` - Final task breakdown structure
- `AgentName`, `AgentResult` - Agent execution types

## Task Breakdown Output

The `prompts/system.md` file defines the task taxonomy schema. Key rules:
- Plain language tasks (no technical jargon)
- Reference visible UI labels from Figma
- Group by UI area into milestones
- Mark non-functional/disabled elements
- Consolidate repeated patterns
