# Figma → Task Breakdown

Extracts Figma design data and uses Claude agents to produce structured task breakdowns for development and QA.

## Setup

```bash
npm install
cp .env.example .env
# Add your Figma token to .env
```

**Requires:** Claude Code CLI (`npm install -g @anthropic-ai/claude-code`)

## Usage

### One Command (Recommended)

Run the full pipeline with a single command:

```
/breakdown https://www.figma.com/design/abc123/MyDesign?node-id=1-2
```

This will:
1. Extract Figma data
2. Run parallel structure + interaction analysis
3. Create task breakdown
4. Validate against taxonomy
5. Generate and open the visual UI
6. Prompt for feedback to improve future runs

### Feedback Loop

After viewing the breakdown, provide feedback to improve and regenerate:

```
/feedback Tasks are too granular - combine table row tasks into one
```

The Feedback Analyst will:
1. Analyze what went wrong (trace root cause)
2. Update the relevant agent prompts and/or taxonomy rules
3. **Re-run affected agents** to fix the current breakdown
4. Regenerate and open the updated `breakdown.html`

This means your feedback immediately updates the current breakdown, not just future runs.

### Manual Steps

**Step 1: Extract Figma Data**

```
/extract https://www.figma.com/design/abc123/MyDesign?node-id=1-2
```

Or use the CLI:
```bash
npm run dev
```

**Step 2: Run Analysis Pipeline**

```
/analyze
```

**Step 3: Generate UI**

```bash
npx tsx src/generate-ui.ts
```

### Direct Agent Invocation

```
@structure-analyst analyze output/extracted.json
@interaction-analyst analyze output/extracted.json
@planner create breakdown from the analysis
@validator validate the breakdown
```

## Agent Pipeline

The pipeline uses 5 specialized Claude agents:

```
┌─────────────────────────────────────────────────────────────┐
│  Phase 0: Extraction                                        │
│  ┌─────────────────────┐                                   │
│  │  Figma Extractor    │  Uses MCP mcp__figma tools        │
│  │  (sonnet)            │  → extracted.json                 │
│  └─────────────────────┘                                   │
│                    ↓                                        │
│  Phase 1: Parallel Analysis                                 │
│  ┌─────────────────────┐  ┌─────────────────────┐          │
│  │  Structure Analyst  │  │  Interaction Analyst │          │
│  │  (sonnet)            │  │  (sonnet)             │          │
│  │  → structure.json   │  │  → interactions.json │          │
│  └─────────────────────┘  └─────────────────────┘          │
│                    ↓                                        │
│  Phase 2: Planner (sonnet)                                  │
│  → Merges analysis, applies taxonomy rules                  │
│  → breakdown.json                                           │
│                    ↓                                        │
│  Phase 3: Validation                                        │
│  ┌─────────────────────┐                                   │
│  │  Validator          │  Checks taxonomy compliance        │
│  │  (sonnet)            │  → validated breakdown.json        │
│  └─────────────────────┘                                   │
└─────────────────────────────────────────────────────────────┘
```

**Agents:**

| Agent | Model | Purpose |
|-------|-------|---------|
| Chunker | sonnet | Cleans and structures raw Figma data |
| Structure Analyst | sonnet | Identifies layout sections, shared elements, screen states |
| Interaction Analyst | sonnet | Identifies UI components, interactions, repeated patterns |
| Planner | sonnet | Merges analysis, creates task breakdown following taxonomy |
| Validator | sonnet | Validates breakdown against taxonomy rules |
| Feedback Analyst | sonnet | Processes user feedback, updates prompts and rules |

**Skills:**

| Skill | Purpose |
|-------|---------|
| taxonomy-rules | Task breakdown rules for dev/QA-friendly output |
| figma-extraction | Rules for cleaning and filtering Figma data |

**Benefits:**
- Parallel execution (analysts run concurrently)
- Model selection per agent (sonnet for fast analysis, sonnet for planning)
- Reusable agent definitions in `.claude/agents/`
- Shared knowledge via skills in `.claude/skills/`
- Declarative tool permissions per agent

## Project Structure

```
src/
├── index.ts           — CLI entry point (Figma extraction)
├── figma.ts           — Figma API client
├── extractor.ts       — Cleans raw Figma JSON
├── ui.ts              — HTML UI generator
└── types.ts           — Shared TypeScript types

.claude/
├── agents/
│   ├── chunker.md              — Raw Figma data cleaning agent
│   ├── structure-analyst.md    — Layout analysis agent
│   ├── interaction-analyst.md  — Component analysis agent
│   ├── planner.md              — Task breakdown agent
│   ├── validator.md            — Validation agent
│   └── feedback-analyst.md     — Feedback processing agent
├── skills/
│   ├── taxonomy-rules/
│   │   └── SKILL.md            — Task taxonomy rules
│   └── figma-extraction/
│       └── SKILL.md            — Figma data cleaning rules
├── commands/
│   ├── breakdown.md            — Full pipeline command (includes feedback)
│   ├── extract.md              — Figma extraction command
│   ├── analyze.md              — Analysis pipeline command
│   └── feedback.md             — Standalone feedback processing
└── settings.json               — Agent permissions

prompts/
└── system.md          — Task taxonomy rules

output/
├── extracted.json     — Cleaned Figma data
├── structure.json     — Structure analysis
├── interactions.json  — Interaction analysis
├── breakdown.json     — Final task breakdown
└── breakdown.html     — Visual task breakdown UI
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `FIGMA_API_TOKEN` | Personal access token from Figma settings |

## Agent Invocation

Agents can be invoked in three ways:

1. **Via slash commands**: `/extract`, `/analyze`
2. **Via @-mentions**: `@structure-analyst analyze the data`
3. **Via Task tool**: Claude auto-delegates based on agent descriptions
