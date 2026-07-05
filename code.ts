// Figma Tints & Shades Generator Backend Logic

interface ColorStep {
  name: string;
  r: number;
  g: number;
  b: number;
  hex: string;
}

// Show UI with appropriate sizing and theme support
figma.showUI(__html__, { width: 440, height: 580, themeColors: true });

// Helper to convert Figma color component to 2-character Hex
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (val: number) => {
    const hex = Math.round(val * 255).toString(16);
    return hex.padStart(2, '0');
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

// Function to send current selection's solid fill color to the UI
function sendSelectionToUI() {
  const selection = figma.currentPage.selection;
  if (selection.length > 0) {
    const node = selection[0];
    if ('fills' in node && Array.isArray(node.fills) && node.fills.length > 0) {
      const fill = node.fills[0];
      if (fill.type === 'SOLID') {
        const color = fill.color;
        const hex = rgbToHex(color.r, color.g, color.b);
        figma.ui.postMessage({ type: 'selection-color', hex });
        return;
      }
    }
  }
  figma.ui.postMessage({ type: 'selection-color', hex: null });
}

// Trigger once UI is loaded
figma.ui.onmessage = async (msg: { type: string; colors?: ColorStep[]; paletteName?: string }) => {
  if (msg.type === 'ready') {
    sendSelectionToUI();
  }

  if (msg.type === 'get-selection') {
    sendSelectionToUI();
  }

  if (msg.type === 'create-swatches') {
    if (msg.colors && msg.paletteName) {
      try {
        await createSwatchesOnCanvas(msg.colors, msg.paletteName);
      } catch (err: unknown) {
        const error = err as Error;
        console.error(error);
        figma.notify("Error creating swatches: " + error.message, { error: true });
      }
    }
  }

  if (msg.type === 'create-styles') {
    if (msg.colors && msg.paletteName) {
      try {
        await createStyles(msg.colors, msg.paletteName);
      } catch (err: unknown) {
        const error = err as Error;
        console.error(error);
        figma.notify("Error saving styles: " + error.message, { error: true });
      }
    }
  }

  if (msg.type === 'cancel') {
    figma.closePlugin();
  }
};

// Monitor selection changes in Figma
figma.on("selectionchange", () => {
  sendSelectionToUI();
});

// Create physical palette cards on the canvas using Auto Layout
async function createSwatchesOnCanvas(colors: ColorStep[], paletteName: string) {
  // Load necessary fonts first
  await Promise.all([
    figma.loadFontAsync({ family: "Inter", style: "Regular" }),
    figma.loadFontAsync({ family: "Inter", style: "Medium" })
  ]);

  // Create outer container frame
  const parentFrame = figma.createFrame();
  parentFrame.name = `Palette: ${paletteName}`;
  parentFrame.layoutMode = "HORIZONTAL";
  parentFrame.primaryAxisSizingMode = "AUTO";
  parentFrame.counterAxisSizingMode = "AUTO";
  parentFrame.itemSpacing = 16;
  parentFrame.paddingLeft = 24;
  parentFrame.paddingRight = 24;
  parentFrame.paddingTop = 24;
  parentFrame.paddingBottom = 24;
  parentFrame.cornerRadius = 16;

  // Modern clean background fill
  parentFrame.fills = [{ type: 'SOLID', color: { r: 0.96, g: 0.96, b: 0.96 } }];

  // Position parent frame in viewport center
  const viewportCenter = figma.viewport.center;
  // Approximated size calculation to center the palette frame
  const totalWidth = (colors.length * 120) + ((colors.length - 1) * 16) + 48;
  parentFrame.x = viewportCenter.x - totalWidth / 2;
  parentFrame.y = viewportCenter.y - 180 / 2;

  for (const step of colors) {
    // Create card container
    const cardFrame = figma.createFrame();
    cardFrame.name = step.name;
    cardFrame.layoutMode = "VERTICAL";
    cardFrame.primaryAxisSizingMode = "AUTO";
    cardFrame.counterAxisSizingMode = "FIXED";
    cardFrame.resize(120, 160);
    cardFrame.itemSpacing = 8;
    cardFrame.paddingLeft = 8;
    cardFrame.paddingRight = 8;
    cardFrame.paddingTop = 8;
    cardFrame.paddingBottom = 8;
    cardFrame.cornerRadius = 12;
    cardFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];

    // Create color preview rectangle
    const rect = figma.createRectangle();
    rect.name = "Color Swatch";
    rect.resize(104, 96);
    rect.cornerRadius = 8;
    rect.fills = [{ type: 'SOLID', color: { r: step.r, g: step.g, b: step.b } }];
    cardFrame.appendChild(rect);

    // Create description/name label
    const labelText = figma.createText();
    labelText.characters = step.name;
    labelText.fontSize = 11;
    labelText.fontName = { family: "Inter", style: "Medium" };
    labelText.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
    cardFrame.appendChild(labelText);

    // Create hex code label
    const hexText = figma.createText();
    hexText.characters = step.hex;
    hexText.fontSize = 10;
    hexText.fontName = { family: "Inter", style: "Regular" };
    hexText.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
    cardFrame.appendChild(hexText);

    parentFrame.appendChild(cardFrame);
  }

  figma.currentPage.appendChild(parentFrame);
  figma.currentPage.selection = [parentFrame];
  figma.viewport.scrollAndZoomIntoView([parentFrame]);
  figma.notify(`Created canvas palette: ${paletteName}`);
}

// Save or update local Figma Paint Styles organized by folder name
async function createStyles(colors: ColorStep[], paletteName: string) {
  const existingStyles = await figma.getLocalPaintStylesAsync();
  let createdCount = 0;
  let updatedCount = 0;

  for (const step of colors) {
    const styleName = `${paletteName}/${step.name}`;
    let style = existingStyles.find(s => s.name === styleName);
    
    if (style) {
      updatedCount++;
    } else {
      style = figma.createPaintStyle();
      style.name = styleName;
      createdCount++;
    }
    
    style.paints = [{ type: 'SOLID', color: { r: step.r, g: step.g, b: step.b } }];
  }

  figma.notify(`Saved styles: ${createdCount} created, ${updatedCount} updated in "${paletteName}/" folder!`);
}
