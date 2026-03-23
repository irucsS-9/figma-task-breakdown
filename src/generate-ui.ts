#!/usr/bin/env npx tsx
import fs from "fs";
import path from "path";
import { generateHtml, parseTaskBreakdown, saveAndOpenHtml } from "./ui";

const outputDir = path.join(process.cwd(), "output");
const breakdownPath = path.join(outputDir, "breakdown.json");

if (!fs.existsSync(breakdownPath)) {
  console.error("Error: output/breakdown.json not found");
  console.error("Run the analysis pipeline first.");
  process.exit(1);
}

const content = fs.readFileSync(breakdownPath, "utf-8");
const breakdown = parseTaskBreakdown(content);

if (!breakdown) {
  console.error("Error: Could not parse breakdown.json");
  process.exit(1);
}

const htmlPath = saveAndOpenHtml(breakdown, outputDir);
console.log(`Generated: ${htmlPath}`);
console.log("Opening in browser...");
