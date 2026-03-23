# Process Feedback on Task Breakdown

Analyze user feedback, update the relevant pipeline components, and regenerate the current breakdown.

## IMPORTANT: WHAT THIS COMMAND DOES

This command does ONE thing: **Update local files to improve the task breakdown pipeline.**

**DO:**
- Read output files to trace root cause
- Edit `prompts/system.md` to add rules
- Edit `.claude/commands/breakdown.md` to update agent prompts
- Re-run affected agents
- Regenerate the HTML

**DO NOT:**
- Create GitHub issues
- Open external URLs
- Send feedback anywhere external
- Do anything other than update local files and re-run agents

## Usage
```
/feedback <your feedback here>
```

## Arguments
- `feedback`: Free-text feedback about the task breakdown (e.g., "tasks are too granular", "missing hover states")

---

## STEP 1: VALIDATE INPUTS

First, check that the required files exist:

```bash
ls -la output/extracted.json output/structure.json output/interactions.json output/breakdown.json
```

If any files are missing, tell the user: "No recent breakdown found. Run /breakdown first, then provide feedback."

---

## STEP 2: SPAWN FEEDBACK ANALYST AGENT

Spawn a Feedback Analyst agent with this EXACT prompt:

```
You are a Feedback Analyst. Your job is to analyze user feedback on task breakdowns and update the relevant pipeline components.

USER FEEDBACK: $ARGUMENTS

MANDATORY ACTIONS - YOU MUST DO ALL OF THESE:

1. Use Read tool to read: output/extracted.json
2. Use Read tool to read: output/structure.json
3. Use Read tool to read: output/interactions.json
4. Use Read tool to read: output/breakdown.json
5. Use Read tool to read: prompts/system.md
6. Use Read tool to read: .claude/commands/breakdown.md
7. Analyze the feedback and trace the root cause
8. Use Edit tool to update the relevant file(s)
9. Report what was changed AND which agents need re-running

## ANALYSIS PROCESS

### Step A: Categorize the feedback
- GRANULARITY: Tasks too detailed or too high-level
- COVERAGE: Missing elements, states, or interactions
- TERMINOLOGY: Wrong language, technical jargon
- STRUCTURE: Wrong grouping, milestone organization
- ACCURACY: Incorrect interpretation of the design

### Step B: Trace the root cause by examining the pipeline outputs

Check each file to find where the issue originated:

1. **extracted.json** - Was the Figma data cleaned correctly?
   - If data wasn't captured → Chunker issue → RE-RUN: ALL (Chunker, Analysts, Planner, Validator)

2. **structure.json** - Was the layout analyzed correctly?
   - If structure was wrong → Structure Analyst issue → RE-RUN: STRUCTURE, PLANNER, VALIDATOR

3. **interactions.json** - Were interactions identified correctly?
   - If interactions were missed → Interaction Analyst issue → RE-RUN: INTERACTION, PLANNER, VALIDATOR

4. **breakdown.json** - Was the breakdown created correctly?
   - If tasks were wrong → Planner issue → RE-RUN: PLANNER, VALIDATOR
   - If jargon wasn't caught → Validator issue → RE-RUN: VALIDATOR

### Step C: Identify which file(s) to update

| Issue Type | File to Update | Section |
|------------|----------------|---------|
| Data cleaning/filtering | .claude/commands/breakdown.md | STEP 3: CHUNKER AGENT |
| Layout/structure detection | .claude/commands/breakdown.md | STEP 4: Agent 1: Structure Analyst |
| Component/interaction detection | .claude/commands/breakdown.md | STEP 4: Agent 2: Interaction Analyst |
| Task creation/naming | .claude/commands/breakdown.md | STEP 5: PLANNER AGENT |
| Task creation/naming | prompts/system.md | (add new rule) |
| Validation rules | .claude/commands/breakdown.md | STEP 6: VALIDATOR AGENT |
| Validation rules | prompts/system.md | (add new rule) |

### Step D: Make surgical updates

When updating files:
- Add SPECIFIC rules with examples, not vague instructions
- Add rules to the appropriate section (e.g., "PROCESSING RULES:", "ANALYSIS CHECKLIST:", etc.)
- Don't remove existing rules unless they directly conflict
- For prompts/system.md, add new rules under the appropriate heading

## EXAMPLES OF GOOD UPDATES

**Feedback: "Table rows should be one task, not 7 separate tasks"**

Update .claude/commands/breakdown.md (Interaction Analyst section):
```
ANALYSIS CHECKLIST:
...existing items...
- IMPORTANT: When you see repeated patterns like "(×N)" in the data, report them as ONE pattern with a count, NOT as individual elements.
```

Update prompts/system.md:
```
## Consolidation Rules
- Repeated UI patterns (table rows, list items, cards) must be ONE task with count
```

RE-RUN: PLANNER, VALIDATOR

**Feedback: "Missing hover and focus states for buttons"**

Update .claude/commands/breakdown.md (Interaction Analyst section):
```
ANALYSIS CHECKLIST:
...existing items...
- For EVERY interactive element, identify ALL states: default, hover, focus, active, disabled.
```

RE-RUN: INTERACTION, PLANNER, VALIDATOR

## OUTPUT FORMAT

After making updates, return EXACTLY this format:

```
FEEDBACK ANALYSIS
================
Category: [GRANULARITY|COVERAGE|TERMINOLOGY|STRUCTURE|ACCURACY]
Root cause: [Which pipeline stage caused the issue]

UPDATES MADE
============
File: [filename]
Section: [which section was updated]
Change: + Added: "[exact text added]"

RE-RUN REQUIRED
===============
Agents: [PLANNER, VALIDATOR] or [INTERACTION, PLANNER, VALIDATOR] or [ALL]
```

CRITICAL: If you do not use Read tools AND Edit tools, you have FAILED.
```

---

## STEP 3: DETERMINE RE-RUN SCOPE

Based on the Feedback Analyst's "RE-RUN REQUIRED" output:

| RE-RUN Value | What to do |
|--------------|------------|
| `VALIDATOR` | Re-run only the Validator agent |
| `PLANNER, VALIDATOR` | Re-run Planner then Validator |
| `INTERACTION, PLANNER, VALIDATOR` | Re-run Interaction Analyst, then Planner, then Validator |
| `STRUCTURE, PLANNER, VALIDATOR` | Re-run Structure Analyst, then Planner, then Validator |
| `ALL` | Re-run Chunker, both Analysts (parallel), Planner, Validator |

---

## STEP 4: RE-RUN AFFECTED AGENTS

### If RE-RUN includes INTERACTION:

Spawn an Interaction Analyst agent with this prompt:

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
        "checkbox toggles surface selection"
      ],
      "dataElements": ["room name", "surface type", "price"],
      "repeatedPatterns": [
        {"name": "table row", "count": 7, "elements": ["room name", "checkboxes"]}
      ]
    }
  ]
}

CRITICAL: If you do not use Read AND Write tools, you have FAILED.
Return only: "Found N components, M interactions. Wrote output/interactions.json"
```

### If RE-RUN includes STRUCTURE:

Spawn a Structure Analyst agent with this prompt:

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

CRITICAL: If you do not use Read AND Write tools, you have FAILED.
Return only: "Analyzed N frames, found M screens. Wrote output/structure.json"
```

### If RE-RUN includes PLANNER:

Spawn a Planner agent with this prompt:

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

### If RE-RUN includes VALIDATOR:

Spawn a Validator agent with this prompt:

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

---

## STEP 5: REGENERATE UI

After all agents complete:

```bash
npx tsx src/generate-ui.ts
```

---

## STEP 6: OPEN UPDATED BREAKDOWN

```bash
open output/breakdown.html
```

---

## STEP 7: REPORT TO USER

Tell the user:
```
✓ Feedback processed and breakdown updated!

CHANGES MADE:
[Show the UPDATES MADE section from the Feedback Analyst]

AGENTS RE-RUN:
[List which agents were re-run]

RESULT:
- [N] milestones, [M] tasks
- Updated breakdown opened in browser
```

---

## Pipeline Summary

```
/feedback "your feedback"
    ↓
STEP 1: Validate input files exist
    ↓
STEP 2: Feedback Analyst analyzes + updates prompts/rules
    ↓
STEP 3: Determine which agents need re-running
    ↓
STEP 4: Re-run affected agents (Interaction → Planner → Validator)
    ↓
STEP 5: Regenerate breakdown.html
    ↓
STEP 6: Open in browser
    ↓
STEP 7: Report results
```

---

## Example

```
/feedback Tasks for the data table are too granular - each row shouldn't be a separate task

[Feedback Analyst updates prompts, determines RE-RUN: PLANNER, VALIDATOR]
[Re-runs Planner with updated rules]
[Re-runs Validator]
[Regenerates HTML]
[Opens browser]

✓ Feedback processed and breakdown updated!

CHANGES MADE:
- prompts/system.md: Added consolidation rule for repeated patterns
- breakdown.md: Updated Planner to consolidate table rows

AGENTS RE-RUN:
- Planner
- Validator

RESULT:
- 4 milestones, 18 tasks (was 23)
- Updated breakdown opened in browser
```
