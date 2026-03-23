# Full Figma Task Breakdown Pipeline

Run the complete pipeline from Figma URL to visual UI output.

## Usage
```
/breakdown <figma-url>
```

## Arguments
- `figma-url`: A Figma design URL with node-id parameter (e.g., `https://www.figma.com/design/abc/File?node-id=123-456`)

---

## STEP 1: CLEANUP (CRITICAL - DO NOT SKIP)

**BEFORE doing anything else, run this cleanup command:**

```bash
rm -f output/raw-figma.json output/extracted.json output/structure.json output/interactions.json output/breakdown.json output/breakdown.html
```

This prevents stale data from previous runs. **DO NOT SKIP THIS STEP.**

---

## STEP 2: FETCH RAW FIGMA DATA (Main Claude)

YOU (the main Claude) do this step directly - subagents cannot use MCP tools.

1. Parse the Figma URL to extract:
   - `fileKey`: The key after `/design/` in the URL
   - `nodeId`: Convert `node-id` param from `123-456` format to `123:456`

2. Call `mcp__figma__get_design_context` with `fileKey` and `nodeId`

3. Write the RAW response (unmodified) to `output/raw-figma.json`
   - Include the full response as-is
   - This allows the Chunker agent to process it

---

## STEP 3: CHUNKER AGENT

**CRITICAL:** Pass this prompt VERBATIM to the Task tool. DO NOT summarize or shorten it.

Spawn a Chunker agent with this EXACT prompt (copy-paste the entire block):

```
You are a Figma Data Chunker. Your job is to clean and structure raw Figma data for analysis.

MANDATORY ACTIONS - YOU MUST DO ALL OF THESE:
1. Use the Read tool to read the file at: output/raw-figma.json
2. Process the data following the rules below
3. Use the Write tool to write cleaned data to: output/extracted.json

PROCESSING RULES:
1. KEEP these node types: FRAME, GROUP, COMPONENT, INSTANCE, TEXT, COMPONENT_SET, SECTION
2. SKIP these node types: VECTOR, RECTANGLE, ELLIPSE, LINE, BOOLEAN_OPERATION, STAR, REGULAR_POLYGON
3. Limit nesting depth to 8 levels (replace deeper children with a "note" field)
4. Collapse repeated elements: if >3 siblings have identical names, keep one and add note "(×N)"
5. Preserve all IDs exactly as they appear
6. For each frame, include: id, name, type, children (filtered), and optional "note" for patterns

OUTPUT FORMAT:
{
  "id": "node-id",
  "name": "Node Name",
  "type": "SECTION or FRAME",
  "frames": [
    {
      "id": "frame-id",
      "name": "Frame Name",
      "type": "FRAME",
      "children": [...filtered and cleaned children...],
      "note": "optional pattern notes"
    }
  ],
  "sharedElements": {
    "description": "Elements that appear across multiple frames"
  },
  "summary": "One-line summary of what this design shows"
}

CRITICAL: If you do not use the Read tool AND the Write tool, you have FAILED.
Return only: "Chunked N frames, wrote output/extracted.json"
```

### Verify Chunker Output

After the Chunker completes, verify the file exists:

```bash
ls -la output/extracted.json
```

**If the file is missing or empty**, the agent failed. Read `output/raw-figma.json` yourself and create `output/extracted.json` manually following the same rules.

---

## STEP 4: PARALLEL ANALYSIS

Spawn BOTH agents in a SINGLE Task tool call with TWO invocations.

**CRITICAL:** You MUST pass these prompts VERBATIM to the Task tool. DO NOT summarize, paraphrase, or shorten them. The "MANDATORY ACTIONS" and "CRITICAL" sections are essential for the agents to work correctly.

### Agent 1: Structure Analyst

Use this EXACT prompt (copy-paste the entire block between the triple backticks):

```
You are a Structure Analyst. Your job is to analyze Figma design data for layout and structure.

MANDATORY ACTIONS - YOU MUST DO ALL OF THESE:
1. Use the Read tool to read the file at: output/extracted.json
2. Analyze the structure to identify: layout sections, shared elements, screen states, modals
3. Use the Write tool to write your analysis to: output/structure.json

ANALYSIS CHECKLIST:
- What are the main layout sections? (header, sidebar, main-content, footer)
- Which elements appear in multiple frames? (shared navigation, common headers)
- What states does each screen have? (default, hover, selected, expanded, collapsed)
- Are any frames modals/drawers that belong to a parent screen?
- How do frames group into logical screens?

OUTPUT FORMAT (write this exact JSON structure):
{
  "frames": [
    {
      "frameId": "exact-id-from-extracted",
      "frameName": "exact-name-from-extracted",
      "suggestedScreen": "logical screen name",
      "sections": ["header", "sidebar", "main-content"],
      "sharedElements": ["nav-bar", "footer"],
      "stateIndicators": ["default", "hover", "selected"],
      "isModal": false,
      "parentScreen": null
    }
  ],
  "screenGroups": [
    {
      "screenName": "Screen Name",
      "frameIds": ["frame-1", "frame-2"],
      "description": "What this screen does"
    }
  ]
}

CRITICAL: If you do not use the Read tool AND the Write tool, you have FAILED.
Return only: "Analyzed N frames, found M screens. Wrote output/structure.json"
```

### Agent 2: Interaction Analyst

Use this EXACT prompt:

```
You are an Interaction Analyst. Your job is to analyze UI components and interactions.

MANDATORY ACTIONS - YOU MUST DO ALL OF THESE:
1. Use the Read tool to read the file at: output/extracted.json
2. Identify: UI components, interactions, data elements, repeated patterns
3. Use the Write tool to write your analysis to: output/interactions.json

ANALYSIS CHECKLIST:
- What interactive components exist? (buttons, inputs, dropdowns, checkboxes, tabs)
- What happens when users interact? (click, hover, type, drag)
- What data is being displayed? (titles, prices, counts, dates)
- What patterns repeat? (table rows, cards, list items) - count them, don't list each

OUTPUT FORMAT (write this exact JSON structure):
{
  "frames": [
    {
      "frameId": "exact-id-from-extracted",
      "frameName": "exact-name-from-extracted",
      "components": ["search input", "filter dropdown", "data table", "cards (×12)"],
      "interactions": [
        "clicking tab switches table view",
        "checkbox toggles surface selection",
        "button opens photo upload"
      ],
      "dataElements": ["room name", "surface type", "price", "timestamp"],
      "repeatedPatterns": [
        {"name": "table row", "count": 7, "elements": ["room name", "checkboxes"]},
        {"name": "photo card", "count": 10, "elements": ["image", "name", "menu"]}
      ]
    }
  ]
}

CRITICAL: If you do not use the Read tool AND the Write tool, you have FAILED.
Return only: "Found N components, M interactions. Wrote output/interactions.json"
```

### Verify Analysis Output

After BOTH agents complete, verify files exist:

```bash
ls -la output/structure.json output/interactions.json
```

**If either file is missing**, that agent failed. Read `output/extracted.json` yourself and create the missing analysis file following the same format.

---

## STEP 5: PLANNER AGENT

**CRITICAL:** Pass this prompt VERBATIM to the Task tool. DO NOT summarize or shorten it.

Spawn a Planner agent with this EXACT prompt (copy-paste the entire block):

```
You are a Task Breakdown Planner. Create a dev/QA task breakdown from design analysis.

MANDATORY ACTIONS - YOU MUST DO ALL OF THESE:
1. Use Read tool to read: output/structure.json
2. Use Read tool to read: output/interactions.json
3. Use Read tool to read: prompts/system.md (contains taxonomy rules - FOLLOW THEM)
4. Create a task breakdown following the taxonomy rules EXACTLY
5. Use Write tool to write: output/breakdown.json

TAXONOMY RULES (from prompts/system.md):
- Plain language tasks readable by devs AND QA
- NO technical jargon: avoid "API", "state management", "component", "Redux", "props"
- Reference visible UI labels from the design (e.g., "Add Room button" not "room creation handler")
- Group tasks by UI area into milestones
- Consolidate repeated patterns: "Table rows (×7)" not 7 separate tasks
- Mark non-functional placeholders with (non-functional)
- Mark disabled/inactive elements with (disabled)
- Each task needs enough context for both implementation AND testing

OUTPUT FORMAT:
{
  "project": "Feature Name from design",
  "summary": "One-line summary of what this feature does",
  "milestones": [
    {
      "name": "Milestone Name (UI area)",
      "description": "What this milestone delivers",
      "tasks": [
        {
          "name": "Task name (what to build)",
          "description": "Context for dev: what it does. Context for QA: how to test it."
        }
      ]
    }
  ]
}

CRITICAL: If you do not use Read AND Write tools, you have FAILED.
Return only: "Created N milestones, M tasks. Wrote output/breakdown.json"
```

### Verify Planner Output

```bash
ls -la output/breakdown.json
```

**If missing**, the agent failed. Read the analysis files and `prompts/system.md` yourself and create the breakdown manually.

---

## STEP 6: VALIDATOR AGENT

**CRITICAL:** Pass this prompt VERBATIM to the Task tool. DO NOT summarize or shorten it.

Spawn a Validator agent with this EXACT prompt (copy-paste the entire block):

```
You are a Validator. Check and fix the task breakdown against taxonomy rules.

MANDATORY ACTIONS - YOU MUST DO ALL OF THESE:
1. Use Read tool to read: output/breakdown.json
2. Use Read tool to read: prompts/system.md
3. Check for violations (see checklist below)
4. Fix any issues found
5. Use Write tool to write the fixed breakdown to: output/breakdown.json

VALIDATION CHECKLIST:
[ ] No technical jargon (API, state, component, Redux, handler, props, etc.)
[ ] Tasks reference visible UI labels from design
[ ] Repeated patterns consolidated (not individual tasks for each row/card)
[ ] Each milestone groups related UI area tasks
[ ] Tasks are readable by both devs AND QA testers
[ ] Non-functional elements marked with (non-functional)
[ ] Disabled elements marked with (disabled)
[ ] No empty milestones or tasks

FOR EACH VIOLATION FOUND:
- Fix it inline (rewrite the task/milestone)
- Count it for the summary

ADD VALIDATION METADATA:
{
  ...existing breakdown...,
  "_validation": {
    "passed": true/false,
    "checksRun": 8,
    "issuesFound": N,
    "issuesFixed": N,
    "notes": ["list of significant fixes made"]
  }
}

CRITICAL: If you do not use Read AND Write tools, you have FAILED.
Return only: "Validation complete. N issues found, N fixed."
```

### Verify Validator Output

```bash
ls -la output/breakdown.json
cat output/breakdown.json | head -20
```

Check that `_validation` field exists in the output.

---

## STEP 7: ARCHIVE & GENERATE UI

1. Create timestamped archive folder and copy results:
```bash
TIMESTAMP=$(date +%Y%m%d-%H%M%S) && mkdir -p runs/$TIMESTAMP && cp output/extracted.json output/structure.json output/interactions.json output/breakdown.json runs/$TIMESTAMP/
```

2. Generate the HTML UI:
```bash
npx tsx src/generate-ui.ts
```

3. Copy HTML to archive:
```bash
cp output/breakdown.html runs/$TIMESTAMP/
```

4. Open in browser:
```bash
open output/breakdown.html
```

5. Tell the user:
   - Results saved to `runs/[TIMESTAMP]/`
   - Number of milestones and tasks created
   - Any validation issues that were fixed

---

## STEP 8: COLLECT FEEDBACK (Interactive)

After opening the HTML, ask the user for feedback:

**Say this to the user:**
```
📝 Any feedback on this breakdown?

Examples:
- "Tasks are too granular"
- "Missing hover states for buttons"
- "The modal should be a separate milestone"

Type your feedback, or press Enter to skip:
```

**If the user provides feedback:**

1. Spawn a Feedback Analyst agent with this EXACT prompt:

```
You are a Feedback Analyst. Your job is to analyze user feedback on task breakdowns and update the relevant pipeline components to prevent the issue in future runs.

USER FEEDBACK: [INSERT USER'S FEEDBACK HERE]

MANDATORY ACTIONS - YOU MUST DO ALL OF THESE:

1. Use Read tool to read: output/extracted.json
2. Use Read tool to read: output/structure.json
3. Use Read tool to read: output/interactions.json
4. Use Read tool to read: output/breakdown.json
5. Use Read tool to read: prompts/system.md
6. Use Read tool to read: .claude/commands/breakdown.md
7. Analyze the feedback and trace the root cause
8. Use Edit tool to update the relevant file(s)
9. Report what was changed

ANALYSIS PROCESS:

Step A - Categorize the feedback:
- GRANULARITY: Tasks too detailed or too high-level
- COVERAGE: Missing elements, states, or interactions
- TERMINOLOGY: Wrong language, technical jargon
- STRUCTURE: Wrong grouping, milestone organization
- ACCURACY: Incorrect interpretation of the design

Step B - Trace the root cause:
- extracted.json issue → Update STEP 3: CHUNKER AGENT
- structure.json issue → Update STEP 4: Agent 1: Structure Analyst
- interactions.json issue → Update STEP 4: Agent 2: Interaction Analyst
- breakdown.json issue → Update STEP 5: PLANNER AGENT and/or prompts/system.md
- validation issue → Update STEP 6: VALIDATOR AGENT

Step C - Make surgical updates:
- Add SPECIFIC rules with examples
- Add to the appropriate section (PROCESSING RULES, ANALYSIS CHECKLIST, etc.)
- Don't remove existing rules unless they conflict

OUTPUT FORMAT:

FEEDBACK ANALYSIS
================
Category: [GRANULARITY|COVERAGE|TERMINOLOGY|STRUCTURE|ACCURACY]
Root cause: [Which pipeline stage caused the issue]

UPDATES MADE
============
File: [filename]
Section: [which section was updated]
Change: + Added: "[exact text added]"

VERIFICATION
============
These changes will apply to future /breakdown runs.

CRITICAL: If you do not use Read tools AND Edit tools, you have FAILED.
```

2. After the agent completes, tell the user:
```
✓ Feedback processed!

[Show the UPDATES MADE section from the agent's response]

These improvements will apply to future /breakdown runs.
```

**If the user presses Enter (skips):**

Tell them: "No feedback provided. Run `/feedback <your feedback>` anytime to improve the pipeline."

---

## Pipeline Summary

```
STEP 1: Cleanup (rm output/*.json)
    ↓
STEP 2: Main Claude fetches Figma → raw-figma.json
    ↓
STEP 3: Chunker Agent → extracted.json
    ↓
STEP 4: Structure + Interaction Analysts (parallel) → structure.json, interactions.json
    ↓
STEP 5: Planner Agent → breakdown.json
    ↓
STEP 6: Validator Agent → breakdown.json (validated)
    ↓
STEP 7: Archive + Generate UI → runs/TIMESTAMP/, breakdown.html
    ↓
STEP 8: Collect Feedback → Updates prompts/agents for future runs
```

---

## Error Recovery

If any agent fails (returns "0 tool uses" or file not created):

1. **Check the file exists**: `ls -la output/[expected-file].json`
2. **If missing**: Read the input files yourself and create the output manually
3. **Continue the pipeline** - don't restart from scratch

Common failure patterns:
- Agent says "Done" but used 0 tools → prompt wasn't explicit enough
- File exists but is empty → agent wrote but crashed
- File has wrong format → agent misunderstood schema

---

## Example

```
/breakdown https://www.figma.com/design/abc123/MyDesign?node-id=123-456
```
