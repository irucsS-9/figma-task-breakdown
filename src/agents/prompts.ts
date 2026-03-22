import fs from "fs";
import path from "path";

// ─── Taxonomy Loading ────────────────────────────────────────────────────────

const TAXONOMY_PATH = path.resolve("prompts/system.md");

function getTaxonomy(): string {
  return fs.readFileSync(TAXONOMY_PATH, "utf-8");
}

// ─── Agent Prompts ───────────────────────────────────────────────────────────

/**
 * Chunker Agent: Groups Figma frames by logical screen and identifies state variations.
 */
export function getChunkerPrompt(featureName: string): string {
  return `You are analyzing Figma design data to group frames by logical screen.

## Feature: ${featureName}

## Your Task
1. Read output/extracted.json
2. Group frames that represent the SAME screen in different states
3. Identify shared UI elements across frames

## Grouping Rules
- Same header/layout + different component states = same screen, different states
- Completely different layouts = different screens
- Modals/drawers = note them, group with parent screen

## Output
Write output/chunker.json with this EXACT structure:
{
  "project": "${featureName}",
  "screens": [
    {
      "name": "descriptive screen name",
      "description": "what this screen shows",
      "frameIds": ["frame-id-1", "frame-id-2"],
      "states": ["default", "hover"],
      "sharedElements": ["header", "sidebar"]
    }
  ]
}

Return ONLY the JSON written to the file. No markdown, no explanation.`;
}

/**
 * Analyzer Agent: Identifies UI patterns, interactions, and data elements per screen.
 */
export function getAnalyzerPrompt(featureName: string): string {
  return `You are analyzing grouped Figma screens to identify UI patterns.

## Feature: ${featureName}

## Your Task
1. Read output/chunker.json (screen groupings)
2. Read output/extracted.json (raw UI elements)
3. For each screen, identify components, interactions, data elements

## Pattern Detection
- Elements appearing 3+ times = repeating pattern (note once, not each)
- Buttons/CTAs = interactive elements
- Text fields with content = data elements
- Dropdowns/inputs = form elements

## Output
Write output/analyzer.json with this EXACT structure:
{
  "project": "${featureName}",
  "screens": [
    {
      "name": "screen name",
      "sections": ["header", "filter sidebar", "main content"],
      "components": ["search input", "filter checkboxes", "product cards (x24)"],
      "interactions": ["clicking filter updates list", "search filters results"],
      "dataElements": ["product title", "price", "rating"]
    }
  ]
}

Return ONLY the JSON written to the file. No markdown, no explanation.`;
}

/**
 * Planner Agent: Creates task breakdown following taxonomy rules.
 * Can receive validation errors from previous attempts for retry.
 */
export function getPlannerPrompt(featureName: string, validationErrors?: string[]): string {
  const taxonomy = getTaxonomy();

  let errorFeedback = "";
  if (validationErrors && validationErrors.length > 0) {
    errorFeedback = `
## IMPORTANT: Fix These Errors From Previous Attempt
${validationErrors.map((e) => `- ${e}`).join("\n")}

Make sure to address ALL errors above in your output.
`;
  }

  return `You are a senior project manager creating a task breakdown from UI analysis.

## Feature: ${featureName}
${errorFeedback}
## Taxonomy Rules (MUST FOLLOW)
${taxonomy}

## Your Task
1. Read output/analyzer.json
2. Create milestones grouped by UI area
3. Write tasks in plain language (works for both dev AND QA)

## Output
Write output/planner.json with this EXACT structure:
{
  "project": "${featureName}",
  "summary": "one-line summary of what this feature does",
  "milestones": [
    {
      "name": "milestone name",
      "description": "what this delivers",
      "tasks": [
        {
          "name": "task name (what to build)",
          "description": "context and details for dev/QA"
        }
      ]
    }
  ]
}

Return ONLY valid JSON written to the file. No markdown, no explanation.`;
}

/**
 * Validator Agent: Validates and fixes task breakdown against taxonomy rules.
 */
export function getValidatorPrompt(featureName: string): string {
  const taxonomy = getTaxonomy();

  return `You are validating and fixing a task breakdown against taxonomy rules.

## Feature: ${featureName}

## Taxonomy Rules
${taxonomy}

## Your Task
1. Read output/planner.json
2. Check each task against taxonomy rules
3. FIX any violations (don't just report them)
4. Output the corrected breakdown

## Validation Checklist
- [ ] Plain language (no jargon like "API", "state management", "Redux", "component")
- [ ] Tasks reference visible UI labels, not technical names
- [ ] Repeated patterns consolidated (not each item tasked separately)
- [ ] Functionality markers correct: (non-functional), (disabled)
- [ ] Each task has name AND description
- [ ] Milestones grouped by UI area

## Output
Write output/breakdown.json with the CORRECTED breakdown (same schema as input).
If no corrections needed, copy the input as-is.

Return ONLY valid JSON written to the file. No markdown, no explanation.`;
}
