// ─── Schema Validation ───────────────────────────────────────────────────────

export interface ValidationError {
  path: string;
  message: string;
}

/**
 * Validates a TaskBreakdown object against the expected schema.
 * Returns an array of validation errors (empty if valid).
 */
export function validateTaskBreakdown(data: unknown): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!data || typeof data !== "object") {
    errors.push({ path: "$", message: "Root must be an object" });
    return errors;
  }

  const obj = data as Record<string, unknown>;

  // Required: project
  if (typeof obj.project !== "string" || !obj.project.trim()) {
    errors.push({ path: "$.project", message: "project is required" });
  }

  // Required: summary
  if (typeof obj.summary !== "string") {
    errors.push({ path: "$.summary", message: "summary is required" });
  }

  // Required: milestones array
  if (!Array.isArray(obj.milestones)) {
    errors.push({ path: "$.milestones", message: "milestones must be an array" });
    return errors;
  }

  if (obj.milestones.length === 0) {
    errors.push({ path: "$.milestones", message: "milestones cannot be empty" });
  }

  // Validate each milestone
  obj.milestones.forEach((m, i) => {
    const mPath = `$.milestones[${i}]`;

    if (!m || typeof m !== "object") {
      errors.push({ path: mPath, message: "milestone must be an object" });
      return;
    }

    const milestone = m as Record<string, unknown>;

    if (typeof milestone.name !== "string" || !milestone.name.trim()) {
      errors.push({ path: `${mPath}.name`, message: "name is required" });
    }

    if (typeof milestone.description !== "string") {
      errors.push({ path: `${mPath}.description`, message: "description is required" });
    }

    if (!Array.isArray(milestone.tasks)) {
      errors.push({ path: `${mPath}.tasks`, message: "tasks must be an array" });
      return;
    }

    // Validate each task
    (milestone.tasks as unknown[]).forEach((t, j) => {
      const tPath = `${mPath}.tasks[${j}]`;

      if (!t || typeof t !== "object") {
        errors.push({ path: tPath, message: "task must be an object" });
        return;
      }

      const task = t as Record<string, unknown>;

      if (typeof task.name !== "string" || !task.name.trim()) {
        errors.push({ path: `${tPath}.name`, message: "name is required" });
      }

      if (typeof task.description !== "string") {
        errors.push({ path: `${tPath}.description`, message: "description is required" });
      }
    });
  });

  return errors;
}

// ─── JSON Extraction ─────────────────────────────────────────────────────────

/**
 * Multi-strategy JSON extraction from raw text.
 * Tries multiple approaches to extract valid JSON.
 */
export function extractJSON<T>(raw: string): T | null {
  // Strategy 1: Direct parse
  try {
    return JSON.parse(raw.trim());
  } catch {
    // Continue to next strategy
  }

  // Strategy 2: Extract from markdown code blocks
  const codeBlockMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1].trim());
    } catch {
      // Continue to next strategy
    }
  }

  // Strategy 3: Find JSON object boundaries
  const objectMatch = raw.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    try {
      return JSON.parse(objectMatch[0]);
    } catch {
      // Continue to next strategy
    }
  }

  // Strategy 4: Attempt JSON repair for common issues
  const repaired = attemptJSONRepair(raw);
  if (repaired) {
    try {
      return JSON.parse(repaired);
    } catch {
      // All strategies failed
    }
  }

  return null;
}

/**
 * Attempts to repair common JSON issues.
 */
function attemptJSONRepair(raw: string): string | null {
  let repaired = raw;

  // Find the JSON object first
  const objectMatch = repaired.match(/\{[\s\S]*\}/);
  if (!objectMatch) return null;

  repaired = objectMatch[0];

  // Remove trailing commas before ] or }
  repaired = repaired.replace(/,\s*([}\]])/g, "$1");

  // Try to close unclosed brackets (for truncated output)
  const openBraces = (repaired.match(/{/g) || []).length;
  const closeBraces = (repaired.match(/}/g) || []).length;
  if (openBraces > closeBraces) {
    repaired += "}".repeat(openBraces - closeBraces);
  }

  const openBrackets = (repaired.match(/\[/g) || []).length;
  const closeBrackets = (repaired.match(/]/g) || []).length;
  if (openBrackets > closeBrackets) {
    repaired += "]".repeat(openBrackets - closeBrackets);
  }

  return repaired !== raw ? repaired : null;
}
