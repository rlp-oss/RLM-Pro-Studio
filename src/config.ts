/**
 * Configuration Module
 *
 * This file centralizes all configurable items for the RLM Pro Studio application.
 * It includes model identifiers for different generation tasks (music, text, image)
 * and application-level flags like maintenance mode.
 *
 * Use Cases:
 * - Changing the underlying GenAI models without hunting through component code.
 * - Toggling application-wide states (e.g., maintenance).
 */

export const CONFIG = {
  MODEL_ID_FULL: "lyria-3-pro-preview",
  MODEL_ID_SHORT: "lyria-3-clip-preview",
  IMAGE_MODEL: "procedural", // $0 cost procedural SVG album art engine
  TEXT_MODEL: "gemini-3.8-flash", // Free-tier eligible Google AI Studio model
  IS_MAINTENANCE_MODE: false,
  ZERO_COST_MODE: true, // Strict zero-cost mode: blocks paid image models and external API spend
  DISABLE_ELEVENLABS: true, // Completely disconnect ElevenLabs to prevent billing
};
