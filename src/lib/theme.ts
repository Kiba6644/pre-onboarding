import { CompanyBranding, DEFAULT_BRANDING } from "@/types/company";

// Convert hex to RGB tuple [r, g, b]
export function hexToRgb(hex: string): [number, number, number] {
  let clean = hex.replace(/^#/, "");
  if (clean.length === 3) {
    clean = clean.split("").map((c) => c + c).join("");
  }
  if (clean.length !== 6) return [14, 78, 77]; // fallback teal
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Convert RGB to Hex
export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[r, g, b].map((x) => clamp(x).toString(16).padStart(2, "0")).join("")}`;
}

// Calculate relative luminance per WCAG 2.1
export function getLuminance(r: number, g: number, b: number): number {
  const [sR, sG, sB] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * sR + 0.7152 * sG + 0.0722 * sB;
}

// Calculate contrast ratio between two hex colors
export function getContrastRatio(hex1: string, hex2: string): number {
  const [r1, g1, b1] = hexToRgb(hex1);
  const [r2, g2, b2] = hexToRgb(hex2);
  const l1 = getLuminance(r1, g1, b1);
  const l2 = getLuminance(r2, g2, b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// Adjust lightness of hex color
export function adjustLightness(hex: string, percent: number): string {
  const [r, g, b] = hexToRgb(hex);
  const amount = Math.round(255 * (percent / 100));
  return rgbToHex(r + amount, g + amount, b + amount);
}

// Blend hex color with white (tint)
export function tintColor(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const f = Math.max(0, Math.min(1, factor));
  return rgbToHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f);
}

// Ensure color meets WCAG AA contrast ratio (4.5:1) against background
export function ensureContrast(colorHex: string, bgHex: string = "#FFFFFF"): string {
  let contrast = getContrastRatio(colorHex, bgHex);
  if (contrast >= 4.5) return colorHex;

  // If contrast fails, darken iteratively
  let adjusted = colorHex;
  let iterations = 0;
  while (contrast < 4.5 && iterations < 15) {
    adjusted = adjustLightness(adjusted, -8);
    contrast = getContrastRatio(adjusted, bgHex);
    iterations++;
  }
  return adjusted;
}

export interface ComputedThemeTokens {
  primary: string;
  primaryHover: string;
  primaryLight: string;
  primaryFg: string;
  accent: string;
  accentHover: string;
  accentLight: string;
  accentFg: string;
  bg: string;
  surface: string;
  surfaceSubtle: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  border: string;
  borderSubtle: string;
  cssVariablesString: string;
}

export function computeThemeTokens(branding?: Partial<CompanyBranding> | null): ComputedThemeTokens {
  const primaryBase = branding?.primaryColor || DEFAULT_BRANDING.primaryColor;
  const accentBase = branding?.accentColor || DEFAULT_BRANDING.accentColor;

  // Calculate contrast-checked versions
  const safePrimary = ensureContrast(primaryBase, "#FAF8F5");
  const primaryHover = adjustLightness(safePrimary, -12);
  const primaryLight = tintColor(safePrimary, 0.92);
  const primaryFg = getContrastRatio(safePrimary, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#16181D";

  const safeAccent = accentBase;
  const accentHover = adjustLightness(safeAccent, -10);
  const accentLight = tintColor(safeAccent, 0.9);
  const accentFg = getContrastRatio(safeAccent, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#16181D";

  // Fixed editorial neutrals per Section 12
  const bg = "#FAF8F5";
  const surface = "#FFFFFF";
  const surfaceSubtle = "#F4F1EA";
  const ink = "#16181D";
  const inkMuted = "#5A606E";
  const inkFaint = "#9BA2B0";
  const border = "#E4E0D8";
  const borderSubtle = "#EFECE6";

  const cssVariablesString = `
    --color-bg: ${bg};
    --color-surface: ${surface};
    --color-surface-subtle: ${surfaceSubtle};
    --color-ink: ${ink};
    --color-ink-muted: ${inkMuted};
    --color-ink-faint: ${inkFaint};
    --color-border: ${border};
    --color-border-subtle: ${borderSubtle};
    --color-primary: ${safePrimary};
    --color-primary-hover: ${primaryHover};
    --color-primary-light: ${primaryLight};
    --color-primary-fg: ${primaryFg};
    --color-accent: ${safeAccent};
    --color-accent-hover: ${accentHover};
    --color-accent-light: ${accentLight};
    --color-accent-fg: ${accentFg};
  `.trim();

  return {
    primary: safePrimary,
    primaryHover,
    primaryLight,
    primaryFg,
    accent: safeAccent,
    accentHover,
    accentLight,
    accentFg,
    bg,
    surface,
    surfaceSubtle,
    ink,
    inkMuted,
    inkFaint,
    border,
    borderSubtle,
    cssVariablesString,
  };
}
