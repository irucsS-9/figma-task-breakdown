# Figma → Task Breakdown

Extracts Figma design data into a clean JSON file, ready for Claude Code to analyze and produce a task breakdown.

## Setup

```bash
npm install
cp .env.example .env
# Add your Figma token to .env
```

## Usage

```bash
npm run dev
```

You'll be prompted to:
1. Paste a Figma URL that includes a `node-id` parameter (right-click a frame or section in Figma → Copy link)
2. Confirm the feature name

The script:
- Extracts design data to `output/extracted.json`
- Runs Claude Code in print mode with streaming output
- Parses the JSON task breakdown
- Generates a visual UI at `output/breakdown.html` and opens it in your browser

**Note:** The URL must include a `node-id` parameter pointing to a specific frame or section. If you paste a URL without `node-id`, you'll see an error with instructions.

## Workflow

```
Copy frame/section link from Figma → npm run dev → paste URL → confirm feature name → task breakdown
```

## Project Structure

```
src/
  index.ts       — CLI entry point
  figma.ts       — Figma API calls
  extractor.ts   — Cleans raw Figma JSON into lean format
  ui.ts          — HTML UI generator for task breakdown
  types.ts       — Shared TypeScript types
prompts/
  system.md      — Your task taxonomy (Claude Code reads this)
output/
  extracted.json — Figma design data
  breakdown.html — Visual task breakdown UI
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `FIGMA_API_TOKEN` | Personal access token from Figma settings |

