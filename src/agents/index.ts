import chalk from "chalk";
import fs from "fs";
import path from "path";
import { TaskBreakdown } from "../types";
import { executeClaudeCode, checkClaudeInstalled } from "./executor";
import { validateTaskBreakdown } from "./schema";
import {
  getChunkerPrompt,
  getAnalyzerPrompt,
  getPlannerPrompt,
  getValidatorPrompt,
} from "./prompts";
import { AgentName, AgentResult } from "./types";

// ─── Configuration ───────────────────────────────────────────────────────────

const OUTPUT_DIR = path.resolve("output");

// Per-agent timeouts (ms)
const TIMEOUTS: Record<AgentName, number> = {
  chunker: 180_000, // 3 min - grouping large datasets
  analyzer: 180_000, // 3 min - pattern detection
  planner: 300_000, // 5 min - complex task creation
  validator: 180_000, // 3 min - validation + fixes
};

const MAX_PLANNER_RETRIES = 3;

// ─── Pipeline Orchestrator ───────────────────────────────────────────────────

/**
 * Runs the full 4-agent pipeline to generate a task breakdown.
 *
 * Pipeline: Chunker → Analyzer → Planner ←→ Validator
 *
 * @param featureName - Name of the feature being analyzed
 * @returns TaskBreakdown - The final validated task breakdown
 */
export async function runPipeline(featureName: string): Promise<TaskBreakdown> {
  // Pre-flight check
  if (!checkClaudeInstalled()) {
    throw new Error(
      "Claude Code is not installed. Install with: npm install -g @anthropic-ai/claude-code"
    );
  }

  console.log(chalk.cyan("\n=== Agent Pipeline Started ===\n"));

  // 1. Chunker
  console.log(chalk.yellow("[1/4] Chunker: Grouping frames by screen..."));
  const chunkerResult = await runAgent("chunker", {
    prompt: getChunkerPrompt(featureName),
    outputFile: path.join(OUTPUT_DIR, "chunker.json"),
  });

  if (!chunkerResult.success) {
    throw new Error(`Chunker failed: ${chunkerResult.error}`);
  }
  console.log(
    chalk.green(`      Done in ${(chunkerResult.durationMs / 1000).toFixed(1)}s\n`)
  );

  // 2. Analyzer
  console.log(chalk.yellow("[2/4] Analyzer: Identifying UI patterns..."));
  const analyzerResult = await runAgent("analyzer", {
    prompt: getAnalyzerPrompt(featureName),
    outputFile: path.join(OUTPUT_DIR, "analyzer.json"),
  });

  if (!analyzerResult.success) {
    throw new Error(`Analyzer failed: ${analyzerResult.error}`);
  }
  console.log(
    chalk.green(`      Done in ${(analyzerResult.durationMs / 1000).toFixed(1)}s\n`)
  );

  // 3. Planner + Validation loop
  console.log(chalk.yellow("[3/4] Planner: Creating task breakdown..."));

  let validationErrors: string[] = [];
  let breakdown: TaskBreakdown | null = null;

  for (let attempt = 1; attempt <= MAX_PLANNER_RETRIES; attempt++) {
    if (attempt > 1) {
      console.log(
        chalk.yellow(
          `      Retry ${attempt}/${MAX_PLANNER_RETRIES} (fixing ${validationErrors.length} errors)...`
        )
      );
    }

    // Run Planner (with error feedback on retries)
    const plannerResult = await runAgent("planner", {
      prompt: getPlannerPrompt(featureName, attempt > 1 ? validationErrors : undefined),
      outputFile: path.join(OUTPUT_DIR, "planner.json"),
    });

    if (!plannerResult.success) {
      console.log(chalk.red(`      Planner failed: ${plannerResult.error}`));
      validationErrors = [`Planner execution failed: ${plannerResult.error}`];
      continue;
    }

    // Validate schema
    const schemaErrors = validateTaskBreakdown(plannerResult.output);
    if (schemaErrors.length > 0) {
      console.log(chalk.red(`      Schema errors: ${schemaErrors.length}`));
      schemaErrors.forEach((e) => {
        console.log(chalk.dim(`        - ${e.path}: ${e.message}`));
      });
      validationErrors = schemaErrors.map((e) => `${e.path}: ${e.message}`);
      continue;
    }

    breakdown = plannerResult.output as TaskBreakdown;
    console.log(
      chalk.green(`      Done in ${(plannerResult.durationMs / 1000).toFixed(1)}s\n`)
    );
    break;
  }

  if (!breakdown) {
    // Best effort: try to return last planner output even if imperfect
    const plannerFile = path.join(OUTPUT_DIR, "planner.json");
    if (fs.existsSync(plannerFile)) {
      try {
        breakdown = JSON.parse(fs.readFileSync(plannerFile, "utf-8"));
        console.log(
          chalk.yellow("      Returning best-effort output (may have issues)\n")
        );
      } catch {
        throw new Error(`Planner failed after ${MAX_PLANNER_RETRIES} attempts`);
      }
    } else {
      throw new Error(`Planner failed after ${MAX_PLANNER_RETRIES} attempts`);
    }
  }

  // 4. Validator (final polish)
  console.log(chalk.yellow("[4/4] Validator: Final validation..."));
  const validatorResult = await runAgent("validator", {
    prompt: getValidatorPrompt(featureName),
    outputFile: path.join(OUTPUT_DIR, "breakdown.json"),
  });

  if (validatorResult.success) {
    breakdown = validatorResult.output as TaskBreakdown;
    console.log(
      chalk.green(`      Done in ${(validatorResult.durationMs / 1000).toFixed(1)}s\n`)
    );
  } else {
    // Validator failed - use planner output directly
    console.log(chalk.yellow(`      Validator failed, using planner output\n`));
    fs.writeFileSync(
      path.join(OUTPUT_DIR, "breakdown.json"),
      JSON.stringify(breakdown, null, 2)
    );
  }

  console.log(chalk.cyan("=== Pipeline Complete ===\n"));
  return breakdown!;
}

// ─── Agent Runner ────────────────────────────────────────────────────────────

async function runAgent(
  name: AgentName,
  options: { prompt: string; outputFile: string }
): Promise<AgentResult> {
  return executeClaudeCode({
    prompt: options.prompt,
    outputFile: options.outputFile,
    timeout: TIMEOUTS[name],
    onOutput: (text) => {
      // Real-time streaming - show agent "thinking"
      process.stdout.write(chalk.dim(text));
    },
  });
}
