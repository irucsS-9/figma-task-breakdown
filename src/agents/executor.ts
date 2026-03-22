import { spawn, execSync } from "child_process";
import fs from "fs";
import { AgentResult } from "./types";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ExecuteOptions {
  prompt: string;
  outputFile: string;
  timeout: number;
  onOutput?: (text: string) => void;
}

// ─── Claude Code Executor ────────────────────────────────────────────────────

/**
 * Executes Claude Code CLI with the given prompt.
 * Uses stdin to pass the prompt (avoids command-line length limits).
 * Verifies the output file exists and contains valid JSON.
 */
export async function executeClaudeCode(options: ExecuteOptions): Promise<AgentResult> {
  const { prompt, outputFile, timeout, onOutput } = options;
  const startTime = Date.now();

  return new Promise((resolve) => {
    // Spawn claude with -p flag for print mode
    // Use stdin to pass the prompt
    // --allowedTools allows Read/Write without prompts
    const proc = spawn("claude", [
      "-p",
      "--allowedTools", "Read,Write,Glob"
    ], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    // Timeout handling
    const timeoutId = setTimeout(() => {
      timedOut = true;
      proc.kill("SIGTERM");
    }, timeout);

    // Stream stdout for real-time feedback
    proc.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      onOutput?.(text);
    });

    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    proc.on("error", (err) => {
      clearTimeout(timeoutId);
      resolve({
        success: false,
        outputPath: outputFile,
        error: `Failed to start Claude Code: ${err.message}. Is it installed? Run: npm install -g @anthropic-ai/claude-code`,
        durationMs: Date.now() - startTime,
      });
    });

    proc.on("close", (code) => {
      clearTimeout(timeoutId);
      const durationMs = Date.now() - startTime;

      // Check for timeout
      if (timedOut) {
        resolve({
          success: false,
          outputPath: outputFile,
          error: `Timed out after ${timeout}ms`,
          durationMs,
        });
        return;
      }

      // Check exit code
      if (code !== 0) {
        resolve({
          success: false,
          outputPath: outputFile,
          error: stderr || `Exit code ${code}`,
          durationMs,
        });
        return;
      }

      // Verify output file exists
      if (!fs.existsSync(outputFile)) {
        resolve({
          success: false,
          outputPath: outputFile,
          error: `Agent did not create output file: ${outputFile}`,
          durationMs,
        });
        return;
      }

      // Verify output is valid JSON
      try {
        const content = fs.readFileSync(outputFile, "utf-8");
        const parsed = JSON.parse(content);
        resolve({
          success: true,
          outputPath: outputFile,
          output: parsed,
          durationMs,
        });
      } catch (e) {
        resolve({
          success: false,
          outputPath: outputFile,
          error: `Output file is not valid JSON: ${e}`,
          durationMs,
        });
      }
    });

    // Send prompt via stdin
    proc.stdin.write(prompt);
    proc.stdin.end();
  });
}

// ─── Pre-flight Check ────────────────────────────────────────────────────────

/**
 * Checks if Claude Code CLI is installed and accessible.
 */
export function checkClaudeInstalled(): boolean {
  try {
    const cmd = process.platform === "win32" ? "where claude" : "which claude";
    const result = execSync(cmd, { encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] });
    return result.trim().length > 0;
  } catch {
    return false;
  }
}
