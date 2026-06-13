/**
 * @fileoverview Type Tiles - Stenographic Shorthand Utilities
 * BSOA stenographic shorthand translation module
 * Process 1.3/1.4: Renders stenographic symbols into standard alphanumeric text
 */

import { StenotypeMapping } from "../types";

/**
 * BSOA Stenographic Shorthand Mapping Dictionary
 * Comprehensive mapping of stenotype symbols to alphanumeric representations
 */
const STENOTYPE_DICTIONARY: StenotypeMapping[] = [
  // Basic consonant mappings
  { stenotype: "P", alphanumeric: "p", category: "SHORTHAND" },
  { stenotype: "B", alphanumeric: "b", category: "SHORTHAND" },
  { stenotype: "T", alphanumeric: "t", category: "SHORTHAND" },
  { stenotype: "D", alphanumeric: "d", category: "SHORTHAND" },
  { stenotype: "K", alphanumeric: "k", category: "SHORTHAND" },
  { stenotype: "G", alphanumeric: "g", category: "SHORTHAND" },
  { stenotype: "F", alphanumeric: "f", category: "SHORTHAND" },
  { stenotype: "V", alphanumeric: "v", category: "SHORTHAND" },
  { stenotype: "TH", alphanumeric: "th", category: "SHORTHAND" },
  { stenotype: "DH", alphanumeric: "dh", category: "SHORTHAND" },
  { stenotype: "S", alphanumeric: "s", category: "SHORTHAND" },
  { stenotype: "Z", alphanumeric: "z", category: "SHORTHAND" },
  { stenotype: "SH", alphanumeric: "sh", category: "SHORTHAND" },
  { stenotype: "ZH", alphanumeric: "zh", category: "SHORTHAND" },
  { stenotype: "CH", alphanumeric: "ch", category: "SHORTHAND" },
  { stenotype: "J", alphanumeric: "j", category: "SHORTHAND" },
  { stenotype: "M", alphanumeric: "m", category: "SHORTHAND" },
  { stenotype: "N", alphanumeric: "n", category: "SHORTHAND" },
  { stenotype: "NG", alphanumeric: "ng", category: "SHORTHAND" },
  { stenotype: "L", alphanumeric: "l", category: "SHORTHAND" },
  { stenotype: "R", alphanumeric: "r", category: "SHORTHAND" },
  { stenotype: "Y", alphanumeric: "y", category: "SHORTHAND" },
  { stenotype: "W", alphanumeric: "w", category: "SHORTHAND" },
  { stenotype: "H", alphanumeric: "h", category: "SHORTHAND" },

  // Vowel mappings
  { stenotype: "A", alphanumeric: "a", category: "SHORTHAND" },
  { stenotype: "E", alphanumeric: "e", category: "SHORTHAND" },
  { stenotype: "I", alphanumeric: "i", category: "SHORTHAND" },
  { stenotype: "O", alphanumeric: "o", category: "SHORTHAND" },
  { stenotype: "U", alphanumeric: "u", category: "SHORTHAND" },

  // Common words (abbreviated)
  { stenotype: "THE", alphanumeric: "the", category: "SHORTHAND" },
  { stenotype: "AND", alphanumeric: "and", category: "SHORTHAND" },
  { stenotype: "TO", alphanumeric: "to", category: "SHORTHAND" },
  { stenotype: "OF", alphanumeric: "of", category: "SHORTHAND" },
  { stenotype: "IN", alphanumeric: "in", category: "SHORTHAND" },
  { stenotype: "IS", alphanumeric: "is", category: "SHORTHAND" },
  { stenotype: "IT", alphanumeric: "it", category: "SHORTHAND" },
  { stenotype: "YOU", alphanumeric: "you", category: "SHORTHAND" },
  { stenotype: "FOR", alphanumeric: "for", category: "SHORTHAND" },
  { stenotype: "WITH", alphanumeric: "with", category: "SHORTHAND" },
  { stenotype: "NOT", alphanumeric: "not", category: "SHORTHAND" },
  { stenotype: "OR", alphanumeric: "or", category: "SHORTHAND" },
  { stenotype: "BE", alphanumeric: "be", category: "SHORTHAND" },
  { stenotype: "ON", alphanumeric: "on", category: "SHORTHAND" },
  { stenotype: "AT", alphanumeric: "at", category: "SHORTHAND" },
  { stenotype: "BY", alphanumeric: "by", category: "SHORTHAND" },
  { stenotype: "FROM", alphanumeric: "from", category: "SHORTHAND" },
  { stenotype: "UP", alphanumeric: "up", category: "SHORTHAND" },
  { stenotype: "OUT", alphanumeric: "out", category: "SHORTHAND" },
  { stenotype: "IF", alphanumeric: "if", category: "SHORTHAND" },
  { stenotype: "AS", alphanumeric: "as", category: "SHORTHAND" },
  { stenotype: "NO", alphanumeric: "no", category: "SHORTHAND" },
  { stenotype: "WAS", alphanumeric: "was", category: "SHORTHAND" },
  { stenotype: "ARE", alphanumeric: "are", category: "SHORTHAND" },
  { stenotype: "HAVE", alphanumeric: "have", category: "SHORTHAND" },
  { stenotype: "HAS", alphanumeric: "has", category: "SHORTHAND" },
  { stenotype: "HAD", alphanumeric: "had", category: "SHORTHAND" },
  { stenotype: "DO", alphanumeric: "do", category: "SHORTHAND" },
  { stenotype: "DOES", alphanumeric: "does", category: "SHORTHAND" },
  { stenotype: "DID", alphanumeric: "did", category: "SHORTHAND" },
  { stenotype: "CAN", alphanumeric: "can", category: "SHORTHAND" },
  { stenotype: "COULD", alphanumeric: "could", category: "SHORTHAND" },
  { stenotype: "WILL", alphanumeric: "will", category: "SHORTHAND" },
  { stenotype: "WOULD", alphanumeric: "would", category: "SHORTHAND" },
  { stenotype: "SHOULD", alphanumeric: "should", category: "SHORTHAND" },
  { stenotype: "MAY", alphanumeric: "may", category: "SHORTHAND" },
  { stenotype: "MIGHT", alphanumeric: "might", category: "SHORTHAND" },
  { stenotype: "MUST", alphanumeric: "must", category: "SHORTHAND" },
];

/**
 * StenographyTranslator - Converts stenographic symbols to alphanumeric text
 * Provides validation, translation, and rendering utilities
 */
export class StenographyTranslator {
  private dictionary: Map<string, string> = new Map();
  private reverseMap: Map<string, string> = new Map();

  constructor() {
    this.initializeDictionary();
  }

  /**
   * Initialize stenotype dictionary from mappings
   */
  private initializeDictionary(): void {
    STENOTYPE_DICTIONARY.forEach((mapping) => {
      const key = mapping.stenotype.toUpperCase();
      this.dictionary.set(key, mapping.alphanumeric);
      this.reverseMap.set(mapping.alphanumeric, key);
    });
  }

  /**
   * Translate stenotype string to alphanumeric
   * Handles multi-character stenotypes and word boundaries
   */
  public translateStenotype(stenotype: string): string {
    if (!stenotype) return "";

    // Convert to uppercase for lookup
    const upper = stenotype.toUpperCase();

    // Direct lookup for full stenotype
    if (this.dictionary.has(upper)) {
      return this.dictionary.get(upper) || stenotype;
    }

    // Try to split into components and translate
    const parts: string[] = [];
    let remaining = upper;

    while (remaining.length > 0) {
      let found = false;

      // Try longest matches first (greedy matching)
      for (let len = Math.min(remaining.length, 4); len > 0; len--) {
        const prefix = remaining.substring(0, len);

        if (this.dictionary.has(prefix)) {
          parts.push(this.dictionary.get(prefix) || prefix);
          remaining = remaining.substring(len);
          found = true;
          break;
        }
      }

      if (!found) {
        // Character not in dictionary, keep as-is
        parts.push(remaining.charAt(0).toLowerCase());
        remaining = remaining.substring(1);
      }
    }

    return parts.join("");
  }

  /**
   * Convert alphanumeric to stenotype (reverse translation)
   */
  public alphanumericToStenotype(text: string): string {
    if (!text) return "";

    const lower = text.toLowerCase();
    const parts: string[] = [];
    let remaining = lower;

    while (remaining.length > 0) {
      let found = false;

      // Try longest matches first
      for (
        let len = Math.min(remaining.length, 4);
        len > 0;
        len--
      ) {
        const prefix = remaining.substring(0, len);

        if (this.reverseMap.has(prefix)) {
          parts.push(this.reverseMap.get(prefix) || prefix);
          remaining = remaining.substring(len);
          found = true;
          break;
        }
      }

      if (!found) {
        // Character not in reverse map
        parts.push(remaining.charAt(0).toUpperCase());
        remaining = remaining.substring(1);
      }
    }

    return parts.join("");
  }

  /**
   * Validate if string is valid stenotype
   */
  public isValidStenotype(stenotype: string): boolean {
    if (!stenotype) return false;

    const upper = stenotype.toUpperCase();

    // Check if entire string is a valid stenotype
    if (this.dictionary.has(upper)) {
      return true;
    }

    // Check if it can be completely translated
    const translated = this.translateStenotype(stenotype);
    return translated.length > 0;
  }

  /**
   * Get all matching stenotypes for a given alphanumeric string
   */
  public getMatchingStenotypes(alphanumeric: string): string[] {
    if (!alphanumeric) return [];

    const lower = alphanumeric.toLowerCase();
    const matches: string[] = [];

    // Direct reverse lookup
    if (this.reverseMap.has(lower)) {
      const steno = this.reverseMap.get(lower);
      if (steno) matches.push(steno);
    }

    // Check for partial matches
    STENOTYPE_DICTIONARY.forEach((mapping) => {
      if (
        mapping.alphanumeric.includes(lower) ||
        lower.includes(mapping.alphanumeric)
      ) {
        matches.push(mapping.stenotype);
      }
    });

    return [...new Set(matches)]; // Remove duplicates
  }

  /**
   * Format stenotype for display in game UI
   * Applies visual styling and symbols
   */
  public formatStenotypForDisplay(stenotype: string): string {
    if (!stenotype) return "";

    // Uppercase and apply special formatting
    const formatted = stenotype.toUpperCase();

    // Add visual indicators for multipart stenotypes
    if (formatted.length > 2) {
      return `【${formatted}】`; // Japanese brackets for visual distinction
    }

    return formatted;
  }

  /**
   * Create learning hint for stenotype
   * Helps students understand the mapping
   */
  public getHint(stenotype: string): string {
    const translation = this.translateStenotype(stenotype);
    return `${stenotype} → ${translation}`;
  }

  /**
   * Get dictionary size
   */
  public getDictionarySize(): number {
    return this.dictionary.size;
  }

  /**
   * Export dictionary for offline caching
   */
  public exportDictionary(): StenotypeMapping[] {
    return STENOTYPE_DICTIONARY;
  }
}

/**
 * Singleton instance
 */
export const stenographyTranslator = new StenographyTranslator();

/**
 * Utility function to check if text contains stenotype patterns
 */
export function containsStenotype(text: string): boolean {
  const stenotypePairs = Array.from(
    stenographyTranslator.exportDictionary()
  );

  return stenotypePairs.some((pair) =>
    text.toUpperCase().includes(pair.stenotype)
  );
}

/**
 * Utility function to detect content category
 * Returns SHORTHAND if text contains stenotype symbols, otherwise STANDARD
 */
export function detectContentCategory(text: string): "STANDARD" | "SHORTHAND" {
  // Check if text matches common stenotype patterns
  const hasUppercase = /[A-Z]{2,}/.test(text); // Two+ consecutive capitals
  const hasSpecialMarkers = /【|】/.test(text); // Japanese brackets

  if (hasUppercase || hasSpecialMarkers || containsStenotype(text)) {
    return "SHORTHAND";
  }

  return "STANDARD";
}

/**
 * Batch translate multiple stenotypes
 */
export function translateBatch(
  stenotypes: string[]
): Array<{ stenotype: string; translation: string }> {
  return stenotypes.map((steno) => ({
    stenotype: steno,
    translation: stenographyTranslator.translateStenotype(steno),
  }));
}

/**
 * Create displayable tile content from raw string
 * Automatically detects and formats stenographic content
 */
export function createDisplayContent(
  rawText: string
): {
  displayString: string;
  category: "STANDARD" | "SHORTHAND";
  hint?: string;
} {
  const category = detectContentCategory(rawText);

  return {
    displayString:
      category === "SHORTHAND"
        ? stenographyTranslator.formatStenotypForDisplay(rawText)
        : rawText,
    category,
    hint:
      category === "SHORTHAND"
        ? stenographyTranslator.getHint(rawText)
        : undefined,
  };
}
