# Analyze Figma Designs

Run the full task breakdown pipeline using specialized agents.

## Prerequisites
- `output/extracted.json` must exist (run `/extract <url>` first)

## Pipeline

Execute these agents in order:

### Phase 1: Parallel Analysis
Launch both agents simultaneously:

1. **@structure-analyst** - Analyzes frame layout and structure
   - Input: `output/extracted.json`
   - Output: `output/structure.json`

2. **@interaction-analyst** - Analyzes UI components and interactions
   - Input: `output/extracted.json`
   - Output: `output/interactions.json`

### Phase 2: Planning (after Phase 1 completes)

3. **@planner** - Creates task breakdown from both analyses
   - Input: `output/structure.json`, `output/interactions.json`, `prompts/system.md`
   - Output: `output/breakdown.json`

### Phase 3: Validation (after Phase 2 completes)

4. **@validator** - Validates breakdown against taxonomy rules
   - Input: `output/breakdown.json`, `prompts/system.md`
   - Output: `output/breakdown.json` (validated)

## Usage
```
/analyze
```

Or manually invoke each agent:
```
@structure-analyst analyze output/extracted.json
@interaction-analyst analyze output/extracted.json
@planner create breakdown from the analysis
@validator validate the breakdown
```
