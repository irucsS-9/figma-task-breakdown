# Figma Organization Guide for Task Breakdown

This guide explains how to structure your Figma designs for optimal task breakdown generation.

---

## Frame Organization

### Use a Section per Feature

Wrap all related frames in a single Figma **Section** named after the feature/project.

```
📁 Section: "Estimate Bulk Update"
   ├── All Rooms - Default
   ├── All Rooms - Drawer Open
   ├── Table Settings Drawer
   └── All Rooms - Empty State
```

**Why:** One URL grabs all frames needed for the breakdown. Right-click the Section → Copy link.

---

### Name Frames: `[Screen] - [State]`

Use a consistent naming pattern so the pipeline can detect which frames are the same screen in different states vs. different screens entirely.

| Frame Name | What It Tells the Pipeline |
|------------|---------------------------|
| `Dashboard - Default` | Dashboard screen, default state |
| `Dashboard - Loading` | Same screen, loading state |
| `Dashboard - Empty State` | Same screen, empty state |
| `Settings Drawer` | Different component (drawer) |
| `User Profile` | Different screen |

**Why:** Frames with the same prefix get grouped together. Different prefixes create separate milestones.

---

### Separate Drawers & Modals

Create drawers, modals, and popovers as their own standalone frames — not embedded in the parent screen.

```
✓ Good:
   ├── All Rooms - Default
   ├── All Rooms - Drawer Open (shows trigger state)
   └── Table Settings Drawer (full drawer design)

✗ Avoid:
   └── All Rooms - With Drawer (everything in one frame)
```

**Why:** Separate frames produce clearer tasks — "Show cog icon that opens drawer" (trigger) vs. "Implement filter dropdowns in drawer" (content).

---

## Layer Naming

### Name Layers Semantically

Layer names become task descriptions. Descriptive names = better tasks.

| Layer Name | Task Generated |
|------------|----------------|
| `Rooms Nav Container` | "Add shadow to Rooms Nav Container" |
| `Frame 452` | "Add shadow to Frame 452" ❌ |
| `Add Room Button` | "Make Add Room Button functional" |
| `Button 3` | "Make Button 3 functional" ❌ |

---

### Name Interactive Elements Clearly

Buttons, inputs, dropdowns, and icons should have names that describe their purpose.

```
✓ Good layer names:
   • "Save Changes Button"
   • "Filter by Task Type Dropdown"
   • "Search Input"
   • "Settings Cog Icon"

✗ Avoid:
   • "Button"
   • "Dropdown 1"
   • "Input Field"
   • "Icon"
```

---

## Structure Best Practices

### Avoid Deep Nesting

The extractor has a depth limit of 8 levels. Unnecessary wrapper frames waste this budget.

```
✗ Too nested:
   Container → Wrapper → Inner → Content → Card → Body → Text

✓ Cleaner:
   Card Container → Card → Text
```

---

### Use Components for Repeated Patterns

When you have repeated UI elements (cards, table rows, list items), use Figma **Components**.

```
✓ Component: "Room Card"
   Used 5 times in sidebar

Result: One task "Implement room cards with drag handle and 3-dot menu"
        Not 5 separate tasks for each card
```

---

## Quick Checklist

Before running the pipeline:

- [ ] Frames wrapped in a **Section** named after the feature
- [ ] Frames named with `[Screen] - [State]` pattern
- [ ] Drawers/modals as **separate frames**
- [ ] Interactive elements have **descriptive layer names**
- [ ] Repeated elements use **Components**
- [ ] Nesting depth is **reasonable** (not excessive wrappers)

---

## Example: Well-Organized Feature

```
📁 Section: "Estimate Bulk Update"
   │
   ├── All Rooms - Default
   │   ├── Page Header
   │   │   ├── Back Arrow Icon
   │   │   ├── Page Title
   │   │   ├── Undo Button
   │   │   ├── Redo Button
   │   │   └── Settings Cog Icon
   │   ├── Rooms Nav
   │   │   ├── All Rooms Nav Item
   │   │   └── Room Card (Component, ×4)
   │   └── Tasks Table
   │       ├── Column Headers
   │       ├── Summary Row
   │       └── Table Row (Component, ×5)
   │
   ├── All Rooms - Drawer Open
   │   └── (same structure, drawer trigger highlighted)
   │
   └── Table Settings Drawer
       ├── Drawer Header
       ├── Filter by Task Type Dropdown
       ├── Filter by Sides Dropdown (disabled)
       └── Columns Checklist
```

This structure produces clean milestones:
1. "Make Changes to Rooms Nav"
2. "Implement All Rooms Page Header"
3. "Implement Tasks Table"
4. "Implement Table Settings Drawer"
