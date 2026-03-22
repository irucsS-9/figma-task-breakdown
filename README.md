# Figma → Task Breakdown

Extracts Figma design data and runs a multi-agent pipeline to produce structured task breakdowns for development and QA.

## Setup

```bash
npm install
cp .env.example .env
# Add your Figma token to .env
```

**Requires:** Claude Code CLI (`npm install -g @anthropic-ai/claude-code`)

## Usage

```bash
npm run dev
```

You'll be prompted to:
1. Paste a Figma URL that includes a `node-id` parameter (right-click a frame or section in Figma → Copy link)
2. Confirm the feature name
3. Choose whether to run the agent pipeline

**Note:** The URL must include a `node-id` parameter pointing to a specific frame or section.

## Agent Pipeline

The tool runs 4 specialized Claude Code agents in sequence:

```
Chunker → Analyzer → Planner ←→ Validator
                        ↑______________|
                        (retry loop)
```

| Agent | Purpose | Timeout |
|-------|---------|---------|
| **Chunker** | Groups frames by logical screen, identifies state variations | 3 min |
| **Analyzer** | Identifies UI patterns, interactions, and data elements | 3 min |
| **Planner** | Creates task breakdown following taxonomy rules | 5 min |
| **Validator** | Validates and fixes breakdown against taxonomy | 3 min |

Each agent outputs intermediate JSON files in `output/` for debugging.

## Workflow

```
Copy frame/section link from Figma → npm run dev → paste URL → confirm name → agent pipeline → HTML UI
```

Or run manually:
```bash
npm run dev      # Extract only (skip pipeline prompt)
npm run ui       # Generate HTML from existing breakdown.json
```

## Project Structure

```
src/
├── index.ts           — CLI entry point
├── figma.ts           — Figma API client
├── extractor.ts       — Cleans raw Figma JSON
├── ui.ts              — HTML UI generator
├── types.ts           — Shared TypeScript types
└── agents/
    ├── index.ts       — Pipeline orchestrator
    ├── executor.ts    — Claude Code CLI wrapper
    ├── prompts.ts     — Agent prompt templates
    ├── schema.ts      — JSON validation
    └── types.ts       — Agent types

prompts/
└── system.md          — Task taxonomy rules

output/
├── extracted.json     — Cleaned Figma data
├── chunker.json       — Screen groupings
├── analyzer.json      — UI pattern analysis
├── planner.json       — Initial task breakdown
├── breakdown.json     — Final validated breakdown
└── breakdown.html     — Visual task breakdown UI
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `FIGMA_API_TOKEN` | Personal access token from Figma settings |

