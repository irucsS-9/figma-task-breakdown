# Extract Figma Data

Extract frame data from a Figma URL.

## Usage
```
/extract <figma-url>
```

## Pipeline

1. **@figma-extractor** - Extracts and cleans Figma data
   - Input: Figma URL with node-id parameter
   - Output: `output/extracted.json`

## Example
```
/extract https://www.figma.com/design/abc123/MyDesign?node-id=1-2
```
