# Figma → Task Breakdown

A CLI tool that extracts Figma design data and uses a multi-agent Claude Code pipeline to produce structured, dev/QA-friendly task breakdowns.

Give it a Figma URL, get back a validated task breakdown with an interactive HTML viewer.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code) (`npm install -g @anthropic-ai/claude-code`)
- A Figma account with a [Personal Access Token](https://www.figma.com/developers/api#access-tokens)
- The [Figma MCP server](https://github.com/anthropics/claude-figma-mcp) configured in Claude Code

## Setup

```bash
git clone <repo-url>
cd figma-task-breakdown
npm install
cp .env.example .env
# Add your Figma Personal Access Token to .env
```

## Usage

### Running the Pipeline

Open Claude Code in the project directory, then run:

```
/breakdown https://www.figma.com/design/abc123/MyDesign?node-id=123-456
```

> **Getting the URL:** In Figma, right-click the frame or section you want to break down → **Copy link**. The URL must include a `node-id` parameter.

This runs the full pipeline:

1. Cleans previous output files
2. Fetches design data from Figma via MCP
3. Chunks and cleans the raw data
4. Runs structure + interaction analysis in parallel
5. Creates a task breakdown following taxonomy rules
6. Validates against the taxonomy
7. Archives results to `runs/YYYYMMDD-HHMMSS/`
8. Generates an interactive HTML breakdown and opens it in your browser
9. Prompts you for feedback

### Giving Feedback

After viewing the breakdown, you can improve it immediately:

```
# When prompted after /breakdown
📝 Any feedback? > Tasks for table rows should be consolidated

# Or standalone at any time
/feedback Tasks are too granular - combine repeated elements
```

The Feedback Analyst traces the root cause, updates the relevant agent prompts or taxonomy rules, **re-runs the affected pipeline stages**, and regenerates the HTML. Your feedback improves both the current result and all future runs.

### Other Commands

```
/extract <figma-url>   # Extract Figma data only (no analysis)
/analyze               # Run analysis on existing extracted.json
/feedback <text>       # Process feedback on the current breakdown
```

## How It Works

The pipeline spawns specialized Claude subagents via slash commands defined in `.claude/commands/`:

```
Figma URL
    ↓
┌──────────────┐
│  Chunker     │  Cleans/filters raw Figma JSON
│  → extracted │
└──────┬───────┘
       ↓
┌──────────────┐  ┌────────────────────┐
│  Structure   │  │  Interaction       │  ← run in parallel
│  Analyst     │  │  Analyst           │
│  → structure │  │  → interactions    │
└──────┬───────┘  └────────┬───────────┘
       └────────┬──────────┘
                ↓
       ┌──────────────┐
       │  Planner     │  Merges analysis + taxonomy rules
       │  → breakdown │
       └──────┬───────┘
              ↓
       ┌──────────────┐
       │  Validator   │  Checks taxonomy compliance
       │  → validated │
       └──────┬───────┘
              ↓
       HTML + Archive
```

### Agents

| Agent | What It Does |
|-------|-------------|
| **Chunker** | Filters raw Figma data — keeps semantic nodes (FRAME, TEXT, COMPONENT), drops visual-only ones (VECTOR, RECTANGLE). Limits nesting depth, collapses repeated siblings. |
| **Structure Analyst** | Identifies layout sections, shared elements across frames, screen states, modals/drawers, and groups frames into logical screens. |
| **Interaction Analyst** | Identifies interactive components (buttons, inputs, dropdowns), user interactions, data elements, and repeated patterns (table rows, cards). |
| **Planner** | Merges both analyses and creates a task breakdown. Tasks use plain language, reference visible UI labels, consolidate repeated patterns, and are readable by both devs and QA. |
| **Validator** | Checks the breakdown against taxonomy rules. Fixes violations (jargon, missing labels, unconsolidated patterns) and adds validation metadata. |
| **Feedback Analyst** | Traces user feedback to the root cause, makes surgical updates to prompts/rules, and re-runs affected pipeline stages. |

Agent definitions live in `.claude/agents/`. Taxonomy rules are in `prompts/system.md`.

## Project Structure

```
.claude/
├── commands/
│   ├── breakdown.md            # Full pipeline (the main entry point)
│   ├── extract.md              # Figma extraction only
│   ├── analyze.md              # Analysis pipeline
│   └── feedback.md             # Standalone feedback processing
├── agents/
│   ├── chunker.md              # Data cleaning agent prompt
│   ├── structure-analyst.md    # Layout analysis agent prompt
│   ├── interaction-analyst.md  # Component/interaction agent prompt
│   ├── planner.md              # Task breakdown agent prompt
│   ├── validator.md            # Validation agent prompt
│   └── feedback-analyst.md     # Feedback processing agent prompt
├── skills/
│   ├── taxonomy-rules/SKILL.md # Task taxonomy rules
│   └── figma-extraction/SKILL.md # Figma data cleaning rules
└── settings.json               # Tool permissions

prompts/
└── system.md                   # Task taxonomy rules (referenced by agents)

output/                         # Pipeline outputs (gitignored)
├── raw-figma.json              # Raw Figma API response
├── extracted.json              # Cleaned/chunked data
├── structure.json              # Structure analysis
├── interactions.json           # Interaction analysis
├── breakdown.json              # Final validated breakdown
└── breakdown.html              # Interactive HTML viewer

runs/                           # Archived results (gitignored)
└── YYYYMMDD-HHMMSS/            # Timestamped copies of each run
```

### `src/` — TypeScript Source (Legacy)

The `src/` directory contains the original TypeScript implementation that predates the Claude Code agent pipeline. **The agent pipeline (`/breakdown`) is now the primary way to use this tool** — it produces better results and supports feedback-driven iteration.

| File | Status | Description |
|------|--------|-------------|
| `src/ui.ts` | **Active** | HTML generation library — used by `generate-ui.ts` and the pipeline |
| `src/generate-ui.ts` | **Active** | Standalone script to regenerate HTML from `breakdown.json` |
| `src/types.ts` | **Active** | Shared TypeScript types (`TaskBreakdown`, `Milestone`, `Task`, Figma types) |
| `src/figma.ts` | Legacy | Figma REST API client (the pipeline uses Figma MCP instead) |
| `src/extractor.ts` | Legacy | JSON cleaning/filtering (replaced by the Chunker agent) |
| `src/index.ts` | Legacy | Interactive CLI entry point with `inquirer` prompts |
| `src/agents/index.ts` | Legacy | Pipeline orchestrator that spawns Claude CLI subprocesses |
| `src/agents/executor.ts` | Legacy | Claude CLI wrapper (`claude -p` with stdin) |
| `src/agents/prompts.ts` | Legacy | Loads taxonomy rules for the legacy pipeline |
| `src/agents/schema.ts` | Legacy | JSON schema validation for breakdown output |
| `src/agents/types.ts` | Legacy | Agent-specific type definitions |

The legacy CLI (`npm run dev`) still works as a fallback but is no longer maintained. It uses the Figma REST API directly and spawns Claude as a subprocess, whereas the agent pipeline uses Figma MCP and Claude Code's native Task tool for better reliability.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `FIGMA_API_TOKEN` | Only for legacy CLI | Personal access token from Figma settings |

> The agent pipeline uses the Figma MCP server for authentication, so the token is only needed if you use `npm run dev`.

## Output Format

The pipeline produces a `breakdown.json` with this structure:

```json
{
  "project": "Feature Name",
  "summary": "One-line description",
  "milestones": [
    {
      "name": "Header Navigation",
      "description": "Top navigation bar with search and user menu",
      "tasks": [
        {
          "name": "Search input with placeholder text",
          "description": "Text input showing 'Search...' placeholder. Typing filters results in real-time. Clear button appears when text is entered."
        }
      ]
    }
  ],
  "_validation": {
    "passed": true,
    "checksRun": 8,
    "issuesFound": 0,
    "issuesFixed": 0
  }
}
```

Tasks follow these rules (defined in `prompts/system.md`):
- Plain language — no technical jargon (no "API", "state management", "Redux")
- Reference visible UI labels from the design
- Group by UI area into milestones
- Consolidate repeated patterns ("Table rows (x7)" not 7 separate tasks)
- Mark non-functional elements with `(non-functional)`
- Readable by both developers and QA testers

## License

MIT
