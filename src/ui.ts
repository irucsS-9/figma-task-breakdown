import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { TaskBreakdown, Milestone, Task, Subtask } from "./types";

// ─── HTML Escaping ───────────────────────────────────────────────────────────

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─── Parse Claude Output ─────────────────────────────────────────────────────

export function parseTaskBreakdown(content: string): TaskBreakdown | null {
  // Try direct JSON parse first
  try {
    return JSON.parse(content.trim());
  } catch {
    // Fall back to extracting from markdown code blocks
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) ||
                      content.match(/(\{[\s\S]*\})/);
    if (!jsonMatch) return null;

    try {
      return JSON.parse(jsonMatch[1].trim());
    } catch {
      return null;
    }
  }
}

// ─── HTML Generation ─────────────────────────────────────────────────────────

function renderSubtask(subtask: Subtask): string {
  return `
    <div class="subtask">
      <div class="subtask-title">${escapeHtml(subtask.name)}</div>
      ${subtask.description ? `<div class="subtask-desc">${escapeHtml(subtask.description)}</div>` : ""}
    </div>`;
}

function renderTask(task: Task): string {
  const subtasksHtml = task.subtasks?.map(renderSubtask).join("") ?? "";
  const meta = [task.type, task.estimate].filter(Boolean).join(" · ");
  const hasBody = task.description || subtasksHtml;

  return `
    <div class="task">
      <div class="task-header" onclick="toggle(this)">
        <div class="task-left">
          <svg class="task-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
          <div class="task-title">${escapeHtml(task.name)}</div>
        </div>
        ${meta ? `<div class="task-meta">${escapeHtml(meta)}</div>` : ""}
      </div>
      ${hasBody ? `<div class="task-body">
        ${task.description ? `<div class="task-desc">${escapeHtml(task.description)}</div>` : ""}
        ${subtasksHtml ? `<div class="subtasks">${subtasksHtml}</div>` : ""}
      </div>` : ""}
    </div>`;
}

function renderMilestone(milestone: Milestone, index: number): string {
  const tasksHtml = milestone.tasks.map(renderTask).join("");

  return `
    <div class="milestone">
      <div class="milestone-header" onclick="toggle(this)">
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
        <span class="milestone-index">${index + 1}</span>
        <div>
          <div class="milestone-title">${escapeHtml(milestone.name)}</div>
          ${milestone.description ? `<div class="milestone-desc">${escapeHtml(milestone.description)}</div>` : ""}
        </div>
      </div>
      <div class="milestone-content">
        <div class="tasks">${tasksHtml}</div>
      </div>
    </div>`;
}

export function generateHtml(breakdown: TaskBreakdown): string {
  const milestonesHtml = breakdown.milestones
    .map((m, i) => renderMilestone(m, i))
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(breakdown.feature)} - Task Breakdown</title>
  <style>
    :root {
      --bg: #0d1117;
      --surface: #161b22;
      --border: #30363d;
      --text: #e6edf3;
      --text-muted: #8b949e;
      --accent: #58a6ff;
      --milestone-bg: #1f2937;
      --task-bg: #21262d;
      --subtask-bg: #2d333b;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 2rem;
      max-width: 900px;
      margin: 0 auto;
    }
    .header {
      margin-bottom: 2rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid var(--border);
    }
    .feature-title {
      font-size: 1.75rem;
      font-weight: 600;
      margin-bottom: 0.5rem;
    }
    .summary {
      color: var(--text-muted);
      font-size: 1rem;
    }
    .milestone {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      margin-bottom: 1.5rem;
      overflow: hidden;
    }
    .milestone-header {
      display: flex;
      align-items: flex-start;
      gap: 1rem;
      padding: 1rem 1.25rem;
      background: var(--milestone-bg);
      cursor: pointer;
      user-select: none;
    }
    .milestone-header:hover { background: #252f3d; }
    .chevron {
      width: 1.25rem;
      height: 1.25rem;
      transition: transform 0.2s;
      flex-shrink: 0;
      margin-top: 0.125rem;
    }
    .collapsed .chevron { transform: rotate(-90deg); }
    .milestone-index {
      background: var(--accent);
      color: var(--bg);
      font-weight: 600;
      font-size: 0.875rem;
      width: 1.75rem;
      height: 1.75rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .milestone-title {
      font-size: 1.125rem;
      font-weight: 600;
    }
    .milestone-desc {
      color: var(--text-muted);
      font-size: 0.875rem;
      margin-top: 0.25rem;
    }
    .milestone-content {
      border-top: 1px solid var(--border);
    }
    .collapsed .milestone-content { display: none; }
    .tasks {
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .task {
      background: var(--task-bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
    }
    .task-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      padding: 0.875rem 1rem;
      cursor: pointer;
      user-select: none;
    }
    .task-header:hover { background: #282e36; }
    .task-left { display: flex; align-items: flex-start; gap: 0.5rem; }
    .task-chevron {
      width: 1rem;
      height: 1rem;
      transition: transform 0.2s;
      flex-shrink: 0;
      margin-top: 0.125rem;
      opacity: 0.6;
    }
    .task.collapsed .task-chevron { transform: rotate(-90deg); }
    .task-title { font-weight: 500; }
    .task-meta {
      color: var(--accent);
      font-size: 0.75rem;
      font-weight: 500;
      white-space: nowrap;
    }
    .task-body {
      padding: 0 1rem 0.875rem 2.25rem;
    }
    .task.collapsed .task-body { display: none; }
    .task-desc {
      color: var(--text-muted);
      font-size: 0.875rem;
    }
    .subtasks {
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }
    .subtask {
      background: var(--subtask-bg);
      border-radius: 4px;
      padding: 0.5rem 0.75rem;
    }
    .subtask-title {
      font-size: 0.875rem;
      font-weight: 500;
    }
    .subtask-desc {
      color: var(--text-muted);
      font-size: 0.8125rem;
      margin-top: 0.125rem;
    }
    .expand-controls {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .expand-btn {
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text-muted);
      padding: 0.375rem 0.75rem;
      border-radius: 4px;
      font-size: 0.8125rem;
      cursor: pointer;
    }
    .expand-btn:hover { background: var(--task-bg); color: var(--text); }
  </style>
</head>
<body>
  <div class="header">
    <h1 class="feature-title">${escapeHtml(breakdown.feature)}</h1>
    ${breakdown.summary ? `<p class="summary">${escapeHtml(breakdown.summary)}</p>` : ""}
  </div>
  <div class="expand-controls">
    <button class="expand-btn" onclick="expandAll()">Expand All</button>
    <button class="expand-btn" onclick="collapseAll()">Collapse All</button>
  </div>
  <div class="milestones">
    ${milestonesHtml}
  </div>
  <script>
    function toggle(el) {
      el.closest('.milestone, .task').classList.toggle('collapsed');
    }
    function expandAll() {
      document.querySelectorAll('.collapsed').forEach(el => el.classList.remove('collapsed'));
    }
    function collapseAll() {
      document.querySelectorAll('.milestone, .task').forEach(el => el.classList.add('collapsed'));
    }
  </script>
</body>
</html>`;
}

// ─── File Operations ─────────────────────────────────────────────────────────

export function saveAndOpenHtml(breakdown: TaskBreakdown, outputDir: string): string {
  const html = generateHtml(breakdown);
  const filePath = path.join(outputDir, "breakdown.html");

  fs.writeFileSync(filePath, html, "utf-8");

  // Open in browser (cross-platform)
  const cmd = process.platform === "darwin" ? "open" :
              process.platform === "win32" ? "start" : "xdg-open";

  exec(`${cmd} "${filePath}"`);

  return filePath;
}
