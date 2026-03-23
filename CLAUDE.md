# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a CLI tool that extracts Figma design data and produces structured task breakdowns using a multi-agent pipeline. It uses Claude Code's Task tool to spawn specialized agents that analyze designs and create dev/QA-friendly task breakdowns.

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Run the CLI (interactive prompts)
npm run build        # Compile TypeScript to dist/
npm start            # Same as dev
npx tsx src/generate-ui.ts  # Generate HTML from breakdown.json
```

### Slash Commands (Primary Usage)

```
/breakdown <figma-url>  # Full pipeline: extract → analyze → plan → validate → UI → feedback
/extract <figma-url>    # Extract Figma data only
/analyze                # Run analysis pipeline on existing extracted.json
/feedback <text>        # Process feedback and update pipeline prompts/rules
```

## Architecture

The tool uses Claude Code's Task tool to spawn specialized agents sequentially and in parallel.

### Pipeline Flow

```
┌─────────────────────────────────────────────────────────────┐
│  Phase 0: Cleanup                                           │
│  → Clear output/*.json files to prevent stale data          │
├─────────────────────────────────────────────────────────────┤
│  Phase 1: Fetch Raw Figma (Main Claude)                     │
│  → mcp__figma__get_design_context (MCP tools only in main)  │
│  → raw-figma.json                                           │
├─────────────────────────────────────────────────────────────┤
│  Phase 2: Chunking (Subagent)                               │
│  ┌─────────────────────┐                                   │
│  │  Chunker Agent      │  Cleans/filters raw Figma data    │
│  │  → extracted.json   │                                   │
│  └─────────────────────┘                                   │
│                    ↓                                        │
│  Phase 3: Parallel Analysis (2 Subagents)                   │
│  ┌─────────────────────┐  ┌─────────────────────┐          │
│  │  Structure Analyst  │  │  Interaction Analyst │          │
│  │  → structure.json   │  │  → interactions.json │          │
│  └─────────────────────┘  └─────────────────────┘          │
│            └──────────┬─────────────────┘                   │
│  Phase 4: Planning (Subagent)                               │
│  ┌─────────────────────┐                                   │
│  │  Planner            │  Merges analysis + taxonomy rules │
│  │  → breakdown.json   │                                   │
│  └─────────────────────┘                                   │
│                    ↓                                        │
│  Phase 5: Validation (Subagent)                             │
│  ┌─────────────────────┐                                   │
│  │  Validator          │  Validates against taxonomy       │
│  │  → breakdown.json   │  (with _validation metadata)      │
│  └─────────────────────┘                                   │
│                    ↓                                        │
│  Phase 6: Archive & UI                                      │
│  → Copy to runs/YYYYMMDD-HHMMSS/                           │
│  → Generate breakdown.html                                  │
│  → Open in browser                                          │
├─────────────────────────────────────────────────────────────┤
│  Phase 7: Feedback (Interactive)                            │
│  ┌─────────────────────┐                                   │
│  │  Feedback Analyst   │  Analyzes user feedback           │
│  │  → Updates prompts  │  Updates relevant agent prompts   │
│  │  → Updates rules    │  Updates taxonomy rules           │
│  └─────────────────────┘                                   │
└─────────────────────────────────────────────────────────────┘
```

### Agent Spawning

Agents are spawned using the Task tool with `subagent_type: general-purpose`. The agent definition files in `.claude/agents/*.md` serve as **prompt templates** - the actual agent prompts are passed directly to the Task tool.

**Important:** The `tools:` frontmatter in agent definition files is documentation only. It does NOT configure actual subagent permissions. To ensure agents use tools, prompts must include explicit "Required Actions" sections.

## Key Files

```
.claude/
├── agents/
│   ├── chunker.md              # Raw Figma data cleaning/structuring
│   ├── structure-analyst.md    # Layout analysis prompt
│   ├── interaction-analyst.md  # Component analysis prompt
│   ├── planner.md              # Task breakdown prompt
│   ├── validator.md            # Validation prompt
│   └── feedback-analyst.md     # Feedback processing and prompt updating
├── skills/
│   ├── taxonomy-rules/SKILL.md # Task taxonomy rules
│   └── figma-extraction/SKILL.md # Figma data cleaning rules
├── commands/
│   ├── breakdown.md            # Full pipeline command (includes feedback step)
│   ├── extract.md              # Extraction command
│   ├── analyze.md              # Analysis command
│   └── feedback.md             # Standalone feedback processing command
└── settings.json               # Tool permissions

src/
├── index.ts           # CLI entry point (legacy)
├── figma.ts           # Figma API client
├── extractor.ts       # JSON cleaning/filtering
├── ui.ts              # HTML generation library
├── generate-ui.ts     # Standalone UI generator script
├── types.ts           # Shared type definitions
└── agents/
    ├── index.ts       # Legacy pipeline (fallback)
    ├── executor.ts    # Claude CLI wrapper (legacy)
    ├── prompts.ts     # Taxonomy loading
    ├── schema.ts      # JSON validation
    └── types.ts       # Agent-specific types

prompts/
└── system.md          # Task taxonomy rules

output/
├── raw-figma.json     # Raw Figma API response
├── extracted.json     # Cleaned/chunked Figma data
├── structure.json     # Structure analysis
├── interactions.json  # Interaction analysis
├── breakdown.json     # Final validated breakdown
└── breakdown.html     # Generated UI

runs/                  # Archived results (gitignored)
└── YYYYMMDD-HHMMSS/   # Timestamped run archives
```

## Key Design Decisions

- **Task tool spawning**: Uses `subagent_type: general-purpose` for all agents. Agent definition files are prompt templates, not configuration.
- **Required Actions**: Agent prompts include explicit "Required Actions" sections to ensure tool usage, since frontmatter `tools:` is documentation only.
- **Parallel analysis**: Structure and Interaction analysts run in parallel (single Task tool call with multiple invocations).
- **Cleanup first**: Pipeline clears output/*.json before each run to prevent stale data contamination.
- **Minimal responses**: Agents return brief summaries (<50 words) to prevent context accumulation.
- **Archive on success**: Results copied to `runs/YYYYMMDD-HHMMSS/` after successful completion.
- **Direct node fetch**: URL must include `node-id` param (right-click frame/section in Figma → Copy link).
- **SECTION handling**: If target node is SECTION, all FRAME children are fetched; if FRAME, only that frame.
- **Node filtering**: Only semantic types (FRAME, GROUP, COMPONENT, TEXT); skips visual-only (VECTOR, RECTANGLE).

## Type System

- `FigmaNode`, `FigmaFrame` - Raw Figma API response types
- `ExtractedElement`, `ExtractedFrame` - Cleaned output types
- `TaskBreakdown`, `Milestone`, `Task` - Final task breakdown structure

## Task Breakdown Output

The `prompts/system.md` file defines the task taxonomy schema. Key rules:
- Plain language tasks (no technical jargon)
- Reference visible UI labels from Figma
- Group by UI area into milestones
- Mark non-functional/disabled elements
- Consolidate repeated patterns

## Feedback System

The pipeline includes a self-improvement mechanism through the Feedback Analyst agent that **updates prompts AND regenerates the current breakdown**.

### How it works

1. User provides feedback via `/feedback` or interactive prompt after `/breakdown`
2. Feedback Analyst traces the root cause by examining pipeline outputs
3. Makes surgical updates to the appropriate files:
   - `prompts/system.md` - Taxonomy rules
   - `.claude/commands/breakdown.md` - Agent prompts
4. **Re-runs affected agents** to update the current breakdown
5. Regenerates `breakdown.html` and opens in browser

### Re-run logic

| Root Cause | Agents Re-Run |
|------------|---------------|
| Chunker issue | ALL (Chunker, Analysts, Planner, Validator) |
| Structure Analyst | STRUCTURE, PLANNER, VALIDATOR |
| Interaction Analyst | INTERACTION, PLANNER, VALIDATOR |
| Planner issue | PLANNER, VALIDATOR |
| Validator issue | VALIDATOR |

### Feedback categories

| Category | Example Feedback | Typical Fix |
|----------|------------------|-------------|
| GRANULARITY | "Tasks too granular" | Add consolidation rules |
| COVERAGE | "Missing hover states" | Update Interaction Analyst |
| TERMINOLOGY | "Too technical" | Update taxonomy rules |
| STRUCTURE | "Wrong milestone grouping" | Update Planner prompt |
| ACCURACY | "Misidentified component" | Update relevant analyst |

### Usage

```
# Interactive (after /breakdown)
📝 Any feedback? > Tasks for table rows should be consolidated

# Standalone (also updates current breakdown)
/feedback Tasks for table rows should be consolidated, not one per row
```

## Troubleshooting

### "0 tool uses" Error
If agents complete without using tools, ensure the prompt includes:
```markdown
## Required Actions
You MUST:
1. Use the Read tool to read [input file]
2. [Process the data]
3. Use the Write tool to write [output file]

If you don't use Read and Write tools, you have FAILED the task.
```

### Stale Data
If results show old data despite new Figma URL:
1. Ensure cleanup runs first: `rm -f output/*.json`
2. Check that extracted.json timestamp matches current run
