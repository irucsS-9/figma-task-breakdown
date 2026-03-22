import "dotenv/config";
import chalk from "chalk";
import inquirer from "inquirer";
import fs from "fs";
import path from "path";
import { parseFigmaUrl, fetchNodeWithChildren } from "./figma";
import { extractFrames } from "./extractor";
import { parseTaskBreakdown, saveAndOpenHtml } from "./ui";
import { runPipeline } from "./agents";

const OUTPUT_DIR = path.resolve("output");
const EXTRACTED_FILE = path.join(OUTPUT_DIR, "extracted.json");
const BREAKDOWN_FILE = path.join(OUTPUT_DIR, "breakdown.json");

async function extract() {
  console.log(chalk.bold.cyan("\n🎨 Figma → Task Breakdown\n"));

  const { input } = await inquirer.prompt([{
    type: "input",
    name: "input",
    message: "Figma URL (with node-id):",
    validate: (v: string) => v.trim().length > 0 || "Required",
  }]);

  const { fileKey, nodeId } = parseFigmaUrl(input.trim());

  console.log(chalk.dim("Fetching node from Figma..."));
  const { frames, rawNodes, nodeName } = await fetchNodeWithChildren(fileKey, nodeId);
  console.log(chalk.green(`✓ Fetched ${frames.length} frame(s) from "${nodeName}"`));

  const { featureName } = await inquirer.prompt([{
    type: "input",
    name: "featureName",
    message: "Feature name:",
    default: nodeName,
  }]);

  console.log(chalk.dim("Extracting..."));
  const extractedFrames = extractFrames(frames, rawNodes);
  console.log(chalk.green(`✓ Extracted ${extractedFrames.reduce((a, f) => a + f.elements.length, 0)} elements`));

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(EXTRACTED_FILE, JSON.stringify({ project: featureName.trim(), frames: extractedFrames }, null, 2));

  console.log(chalk.bold.green(`\n✅ Saved to: ${EXTRACTED_FILE}\n`));

  // Ask if user wants to run the agent pipeline
  const { shouldRunPipeline } = await inquirer.prompt([{
    type: "confirm",
    name: "shouldRunPipeline",
    message: "Run agent pipeline to generate task breakdown?",
    default: true,
  }]);

  if (shouldRunPipeline) {
    try {
      const breakdown = await runPipeline(featureName.trim());
      saveAndOpenHtml(breakdown, OUTPUT_DIR);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(chalk.red(`\n❌ Pipeline failed: ${errorMessage}`));
      console.log(chalk.dim("Check intermediate files in output/ for debugging"));
      console.log(chalk.dim(`\nYou can also run manually: ${chalk.cyan("npm run ui")}\n`));
      process.exit(1);
    }
  } else {
    const systemPromptPath = path.resolve("prompts", "system.md");
    console.log(chalk.bold.yellow("Run this in Claude Code:\n"));
    console.log(chalk.white(`Read ${EXTRACTED_FILE} and ${systemPromptPath}. Generate a task breakdown and write the JSON to ${BREAKDOWN_FILE}\n`));
    console.log(chalk.dim(`Then run: ${chalk.cyan("npm run ui")}\n`));
  }
}

function generateUI() {
  if (!fs.existsSync(BREAKDOWN_FILE)) {
    console.error(chalk.red(`\n❌ ${BREAKDOWN_FILE} not found. Run the extract step first and have Claude create the breakdown.\n`));
    process.exit(1);
  }

  const content = fs.readFileSync(BREAKDOWN_FILE, "utf-8");
  const breakdown = parseTaskBreakdown(content);

  if (!breakdown) {
    console.error(chalk.red("\n❌ Could not parse breakdown.json\n"));
    process.exit(1);
  }

  const htmlPath = saveAndOpenHtml(breakdown, OUTPUT_DIR);
  console.log(chalk.bold.green(`\n✅ UI generated: ${htmlPath}`));
  console.log(chalk.dim("Opening in browser...\n"));
}

const command = process.argv[2];

if (command === "ui") {
  generateUI();
} else {
  extract().catch((err) => {
    console.error(chalk.red("\n❌ Error:"), err.message);
    process.exit(1);
  });
}
