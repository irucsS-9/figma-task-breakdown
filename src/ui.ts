import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { TaskBreakdown, Milestone, Task } from "./types";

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

function renderTask(task: Task, depth: number = 0): string {
  const indent = depth > 0 ? 'subtask' : '';
  return `
    <div class="task ${indent}" data-depth="${depth}">
      <div class="task-row" onclick="toggleTask(this)">
        <span class="chevron">›</span>
        <span class="checkbox"></span>
        <span class="task-name">${escapeHtml(task.name)}</span>
      </div>
      <div class="task-content">
        <div class="task-desc">${escapeHtml(task.description)}</div>
      </div>
    </div>`;
}

function renderMilestone(milestone: Milestone): string {
  const tasksHtml = milestone.tasks.map(t => renderTask(t, 0)).join("");

  return `
    <div class="milestone">
      <div class="milestone-row" onclick="toggleMilestone(this)">
        <span class="chevron">›</span>
        <span class="checkbox"></span>
        <span class="milestone-name">${escapeHtml(milestone.name)}</span>
      </div>
      <div class="milestone-content">
        ${milestone.description ? `<div class="milestone-desc">${escapeHtml(milestone.description)}</div>` : ""}
        <div class="tasks">${tasksHtml}</div>
      </div>
    </div>`;
}

export function generateHtml(breakdown: TaskBreakdown): string {
  const milestonesHtml = breakdown.milestones
    .map(m => renderMilestone(m))
    .join("");

  const totalTasks = breakdown.milestones.reduce((sum, m) => sum + m.tasks.length, 0);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(breakdown.project)} - Task Breakdown</title>
  <style>
    :root {
      --bg: #1a1a1a;
      --surface: #242424;
      --surface-hover: #2a2a2a;
      --border: #333;
      --text: #e0e0e0;
      --text-muted: #888;
      --text-dim: #666;
      --accent: #4a9eff;
      --checkbox-border: #555;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      font-size: 14px;
    }

    .container {
      max-width: 800px;
      margin: 0 auto;
      padding: 24px;
    }

    .header {
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
    }

    .project-title {
      font-size: 20px;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .summary {
      color: var(--text-muted);
      font-size: 13px;
    }

    .stats {
      display: flex;
      gap: 16px;
      margin-top: 12px;
      font-size: 12px;
      color: var(--text-dim);
    }

    .controls {
      display: flex;
      gap: 8px;
      margin-bottom: 16px;
    }

    .control-btn {
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text-muted);
      padding: 6px 12px;
      border-radius: 4px;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.15s;
    }

    .control-btn:hover {
      background: var(--surface-hover);
      color: var(--text);
    }

    /* Milestone styles */
    .milestone {
      margin-bottom: 2px;
    }

    .milestone-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      background: var(--surface);
      cursor: pointer;
      user-select: none;
      border-radius: 4px;
      transition: background 0.15s;
    }

    .milestone-row:hover {
      background: var(--surface-hover);
    }

    .milestone-name {
      font-weight: 500;
      flex: 1;
    }

    .milestone-content {
      padding-left: 20px;
      overflow: hidden;
      transition: max-height 0.2s;
    }

    .milestone.collapsed .milestone-content {
      display: none;
    }

    .milestone-desc {
      color: var(--text-muted);
      font-size: 12px;
      padding: 8px 12px 8px 28px;
    }

    /* Task styles */
    .tasks {
      display: flex;
      flex-direction: column;
    }

    .task {
      margin-bottom: 1px;
    }

    .task-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      cursor: pointer;
      user-select: none;
      border-radius: 4px;
      transition: background 0.15s;
    }

    .task-row:hover {
      background: var(--surface-hover);
    }

    .task-name {
      flex: 1;
    }

    .task-content {
      padding-left: 28px;
      overflow: hidden;
    }

    .task.collapsed .task-content {
      display: none;
    }

    .task-desc {
      color: var(--text-muted);
      font-size: 12px;
      padding: 4px 12px 12px 28px;
      line-height: 1.6;
    }

    .subtask {
      margin-left: 20px;
    }

    /* Chevron */
    .chevron {
      width: 16px;
      height: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-dim);
      font-size: 14px;
      transition: transform 0.15s;
      flex-shrink: 0;
    }

    .milestone.expanded > .milestone-row .chevron,
    .task.expanded > .task-row .chevron {
      transform: rotate(90deg);
    }

    .milestone.collapsed > .milestone-row .chevron,
    .task.collapsed > .task-row .chevron {
      transform: rotate(0deg);
    }

    /* Checkbox */
    .checkbox {
      width: 16px;
      height: 16px;
      border: 1.5px solid var(--checkbox-border);
      border-radius: 50%;
      flex-shrink: 0;
      transition: all 0.15s;
    }

    .checkbox:hover {
      border-color: var(--accent);
    }

    .checkbox.checked {
      background: var(--accent);
      border-color: var(--accent);
    }

    .checkbox.checked::after {
      content: '✓';
      color: white;
      font-size: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
    }

    /* Non-functional / disabled markers */
    .task-name:has-text("(non-functional)"),
    .task-name:has-text("(disabled)") {
      color: var(--text-muted);
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 class="project-title">${escapeHtml(breakdown.project)}</h1>
      ${breakdown.summary ? `<p class="summary">${escapeHtml(breakdown.summary)}</p>` : ""}
      <div class="stats">
        <span>${breakdown.milestones.length} milestones</span>
        <span>${totalTasks} tasks</span>
      </div>
    </div>

    <div class="controls">
      <button class="control-btn" onclick="expandAll()">Expand All</button>
      <button class="control-btn" onclick="collapseAll()">Collapse All</button>
    </div>

    <div class="milestones">
      ${milestonesHtml}
    </div>
  </div>

  <script>
    // Initialize all as expanded
    document.querySelectorAll('.milestone, .task').forEach(el => {
      el.classList.add('expanded');
    });

    function toggleMilestone(row) {
      const milestone = row.closest('.milestone');
      milestone.classList.toggle('expanded');
      milestone.classList.toggle('collapsed');
    }

    function toggleTask(row) {
      const task = row.closest('.task');
      task.classList.toggle('expanded');
      task.classList.toggle('collapsed');
    }

    function toggleCheckbox(e) {
      e.stopPropagation();
      e.target.classList.toggle('checked');
    }

    // Add click handlers to checkboxes
    document.querySelectorAll('.checkbox').forEach(cb => {
      cb.addEventListener('click', toggleCheckbox);
    });

    function expandAll() {
      document.querySelectorAll('.milestone, .task').forEach(el => {
        el.classList.remove('collapsed');
        el.classList.add('expanded');
      });
    }

    function collapseAll() {
      document.querySelectorAll('.milestone, .task').forEach(el => {
        el.classList.add('collapsed');
        el.classList.remove('expanded');
      });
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
