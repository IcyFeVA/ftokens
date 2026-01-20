// Show the UI
figma.showUI(__html__, { width: 400, height: 500 });

// --- Types ---
interface LocalVariableValue {
  r: number;
  g: number;
  b: number;
  a?: number;
}

// --- Helpers ---

function componentToHex(c: number): string {
  const hex = Math.round(c * 255).toString(16);
  return hex.length === 1 ? '0' + hex : hex;
}

function rgbToHex({ r, g, b, a }: LocalVariableValue): string {
  if (a !== undefined && a < 1) {
    return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${parseFloat(a.toFixed(2))})`;
  }
  return '#' + componentToHex(r) + componentToHex(g) + componentToHex(b);
}

async function resolveValue(value: any, variables: any[]): Promise<string | number> {
  if (typeof value === 'object' && 'type' in value && value.type === 'VARIABLE_ALIAS') {
    const resolvedVar = await figma.variables.getVariableByIdAsync(value.id);
    if (resolvedVar) {
      // Resolve alias using the first available mode
      const firstModeId = Object.keys(resolvedVar.valuesByMode)[0];
      const modeValue = resolvedVar.valuesByMode[firstModeId];
      return await resolveValue(modeValue, variables);
    }
  }

  if (typeof value === 'object' && 'r' in value) {
    return rgbToHex(value as LocalVariableValue);
  }

  return value;
}

// --- Main Logic ---

async function getVariables() {
  const vars = await figma.variables.getLocalVariablesAsync();
  return vars.sort((a: any, b: any) => a.name.localeCompare(b.name));
}

async function processCollections() {
  const variables = await getVariables();
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  return { variables, collections };
}

// --- Generators ---

async function generateTokensJSON() {
  const variables = await figma.variables.getLocalVariablesAsync();
  const collections = await figma.variables.getLocalVariableCollectionsAsync();

  const tokensJSON: any = {
    collections: [],
    variables: []
  };

  // Process collections
  for (const collection of collections) {
    tokensJSON.collections.push({
      id: collection.id,
      name: collection.name,
      modes: collection.modes.map((m: any) => ({
        modeId: m.modeId,
        name: m.name
      }))
    });
  }

  // Process ALL variables
  for (const variable of variables) {
    const varData: any = {
      id: variable.id,
      name: variable.name,
      resolvedType: variable.resolvedType,
      collectionId: variable.variableCollectionId,
      values: {}
    };

    // Get values for each mode
    for (const modeId in variable.valuesByMode) {
      const rawValue = variable.valuesByMode[modeId];
      let resolvedValue = rawValue;

      // Resolve the value (handle aliases, colors, etc.)
      if (typeof rawValue === 'object' && rawValue && 'type' in rawValue && rawValue.type === 'VARIABLE_ALIAS') {
        const aliasedVar = await figma.variables.getVariableByIdAsync(rawValue.id);
        if (aliasedVar) {
          resolvedValue = `{alias:${aliasedVar.name}}`;
        }
      } else if (typeof rawValue === 'object' && rawValue && 'r' in rawValue) {
        resolvedValue = rgbToHex(rawValue as LocalVariableValue);
      }

      varData.values[modeId] = {
        raw: rawValue,
        resolved: resolvedValue
      };
    }

    tokensJSON.variables.push(varData);
  }

  return JSON.stringify(tokensJSON, null, 2);
}

async function generateThemeTS() {
  const { variables, collections } = await processCollections();

  // 1. Primitive Colors (MantineColorsTuple)
  const primitiveGroups: Record<string, string[]> = {};


  for (const v of variables) {
    if (v.resolvedType === 'COLOR') {
      const parts = v.name.split('/');
      if (parts.length === 2 && !isNaN(parseInt(parts[1]))) {
        const groupName = parts[0];
        const index = parseInt(parts[1]);

        if (!primitiveGroups[groupName]) {
          primitiveGroups[groupName] = new Array(10).fill("''");
        }

        const firstModeId = Object.keys(v.valuesByMode)[0];
        const value = v.valuesByMode[firstModeId];
        const hex = await resolveValue(value, variables);

        if (index >= 0 && index < 10) {
          primitiveGroups[groupName][index] = `'${hex}'`;
        }
      }
    }
  }

  let primitivesOutput = `// --- Primitive Color Palettes ---\n`;
  Object.keys(primitiveGroups).forEach((group: string) => {
    primitivesOutput += `const ${group}: MantineColorsTuple = [\n  ${primitiveGroups[group].join(',\n  ')}\n];\n\n`;
  });

  let themeDef = `// --- Theme Definition ---\nexport const theme = createTheme({\n  primaryColor: 'primary',\n\n  colors: {\n`;
  Object.keys(primitiveGroups).forEach((group: string) => {
    themeDef += `    '${group}': ${group},\n`;
  });
  themeDef += `  },\n\n`;

  const otherTokens: Record<string, Record<string, string>> = {
    radius: {},
    spacing: {},
    fontSizes: {}
  };

  variables.forEach((v: any) => {
    if (v.resolvedType === 'FLOAT') {
      if (v.name.startsWith('radius/') || v.name.startsWith('Radius/')) {
        const key = v.name.split('/')[1];
        const val = v.valuesByMode[Object.keys(v.valuesByMode)[0]];
        otherTokens.radius[key] = `'${val}px'`;
      } else if (v.name.startsWith('spacing/') || v.name.startsWith('Spacing/')) {
        const key = v.name.split('/')[1];
        const val = v.valuesByMode[Object.keys(v.valuesByMode)[0]];
        otherTokens.spacing[key] = `'${val}px'`;
      }
    }
  });

  ['radius', 'spacing', 'fontSizes'].forEach((cat: string) => {
    const keys = Object.keys(otherTokens[cat]);
    if (keys.length > 0) {
      themeDef += `  ${cat}: {\n`;
      keys.forEach((k: string) => {
        themeDef += `    '${k}': ${otherTokens[cat][k]},\n`;
      });
      themeDef += `  },\n\n`;
    }
  });

  themeDef += `  other: {\n    // Semantic tokens are mapped to CSS variables below\n  },\n  components,\n});\n`;

  const semanticCollection = collections.find((c: any) => (c.modes.length > 0 && c.name.toLowerCase().includes('semantic')) || c.modes.length > 1);
  const collectionToUse = semanticCollection || collections[0];

  let resolverOutput = `\n// --- Semantic Token Resolver (Light/Dark Mode) ---\n\nexport const resolver: CSSVariablesResolver = (theme) => ({\n  variables: {\n    // Variables available in all color schemes (defaulting to light)\n`;

  const modes = collectionToUse ? collectionToUse.modes : [];
  const lightMode = modes.find((m: any) => m.name.toLowerCase() === 'light');
  const darkMode = modes.find((m: any) => m.name.toLowerCase() === 'dark');

  resolverOutput += `    '--background-transparent': 'rgba(255, 255, 255, 0)',\n    '--neutral-black': '#000000',\n    '--neutral-white': '#ffffff',\n  },\n`;

  if (lightMode) {
    resolverOutput += `  light: {\n`;
    for (const v of variables) {
      if (v.variableCollectionId === collectionToUse.id && v.resolvedType === 'COLOR') {
        const val = v.valuesByMode[lightMode.modeId];
        if (val) {
          const hex = await resolveValue(val, variables);
          const cssName = '--' + v.name.replace(/\//g, '-').toLowerCase();
          resolverOutput += `    '${cssName}': '${hex}',\n`;
        }
      }
    }
    resolverOutput += `  },\n`;
  }

  if (darkMode) {
    resolverOutput += `  dark: {\n`;
    for (const v of variables) {
      if (v.variableCollectionId === collectionToUse.id && v.resolvedType === 'COLOR') {
        const val = v.valuesByMode[darkMode.modeId];
        if (val) {
          const hex = await resolveValue(val, variables);
          const cssName = '--' + v.name.replace(/\//g, '-').toLowerCase();
          resolverOutput += `    '${cssName}': '${hex}',\n`;
        }
      }
    }
    resolverOutput += `  },\n`;
  }

  resolverOutput += `});\n`;


  const fullContent = `'use client';\n\nimport { createTheme, type MantineColorsTuple, type CSSVariablesResolver } from '@mantine/core';\nimport { components } from './theme-components';\n\n` + primitivesOutput + themeDef + resolverOutput;
  return fullContent;
}

async function generateGlobalCSS() {
  const variables = await figma.variables.getLocalVariablesAsync();
  const collections = await figma.variables.getLocalVariableCollectionsAsync();

  // Find the Primitives collection (single mode) and Tokens collection (multi-mode)
  const primitivesCollection = collections.find((c: any) =>
    c.modes.length === 1 && c.name.toLowerCase().includes('primitive')
  );
  const tokensCollection = collections.find((c: any) => c.modes.length > 1);

  let css = `:root {\n`;

  // Export ALL color primitives from the Primitives collection
  if (primitivesCollection) {
    css += `  /* --- Primitive Colors --- */\n`;
    const primitiveColors = variables.filter((v: any) =>
      v.variableCollectionId === primitivesCollection.id && v.resolvedType === 'COLOR'
    );

    for (const v of primitiveColors) {
      const firstModeId = Object.keys(v.valuesByMode)[0];
      const val = v.valuesByMode[firstModeId];
      const hex = await resolveValue(val, variables);
      const cssName = '--' + v.name.replace(/\//g, '-').toLowerCase();
      css += `  ${cssName}: ${hex};\n`;
    }
  }

  // Export ALL numeric tokens (from any collection)
  css += `\n  /* --- Numeric Tokens (Spacing, Radius, Padding, etc.) --- */\n`;
  const numericVars = variables.filter((v: any) => v.resolvedType === 'FLOAT');
  for (const v of numericVars) {
    const cssName = '--' + v.name.replace(/\//g, '-').toLowerCase();
    const firstModeId = Object.keys(v.valuesByMode)[0];
    const val = v.valuesByMode[firstModeId];
    css += `  ${cssName}: ${val}px;\n`;
  }

  // Export semantic tokens (from Tokens collection with Light/Dark modes)
  if (tokensCollection) {
    const modes = tokensCollection.modes;
    const lightMode = modes.find((m: any) => m.name.toLowerCase() === 'light') || modes[0];

    css += `\n  /* --- Semantic Tokens (Default/Light) --- */\n`;
    if (lightMode) {
      const semanticVars = variables.filter((v: any) =>
        v.variableCollectionId === tokensCollection.id && v.resolvedType === 'COLOR'
      );

      for (const v of semanticVars) {
        const val = v.valuesByMode[lightMode.modeId];
        if (val) {
          const hex = await resolveValue(val, variables);
          const cssName = '--' + v.name.replace(/\//g, '-').toLowerCase();
          css += `  ${cssName}: ${hex};\n`;
        }
      }
    }

    css += `}\n\n`;

    // Dark mode overrides
    const darkMode = modes.find((m: any) => m.name.toLowerCase() === 'dark');
    if (darkMode) {
      css += `/* --- Dark Mode Overrides --- */\n[data-theme="dark"] {\n`;
      const semanticVars = variables.filter((v: any) =>
        v.variableCollectionId === tokensCollection.id && v.resolvedType === 'COLOR'
      );

      for (const v of semanticVars) {
        const val = v.valuesByMode[darkMode.modeId];
        if (val) {
          const hex = await resolveValue(val, variables);
          const cssName = '--' + v.name.replace(/\//g, '-').toLowerCase();
          css += `  ${cssName}: ${hex};\n`;
        }
      }
      css += `}\n`;
    }
  }

  return css;
}

figma.ui.onmessage = async (msg: { type: string }) => {
  if (msg.type === 'export-json') {
    try {
      const code = await generateTokensJSON();
      figma.ui.postMessage({ type: 'export-result', code });
    } catch (e) {
      figma.ui.postMessage({ type: 'error', message: String(e) });
    }
  } else if (msg.type === 'export-theme') {
    try {
      const code = await generateThemeTS();
      figma.ui.postMessage({ type: 'export-result', code });
    } catch (e) {
      figma.ui.postMessage({ type: 'error', message: String(e) });
    }
  } else if (msg.type === 'export-css') {
    try {
      const code = await generateGlobalCSS();
      figma.ui.postMessage({ type: 'export-result', code });
    } catch (e) {
      figma.ui.postMessage({ type: 'error', message: String(e) });
    }
  }
};
