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
  MODEL_ID_FULL: "rlm-local-procedural-synth-v1",
  MODEL_ID_SHORT: "rlm-local-procedural-synth-v1",
  IMAGE_MODEL: "procedural", // $0 cost procedural SVG album art engine
  TEXT_MODEL: "procedural", // $0 cost deterministic local reasoning & lyrics engine
  IS_MAINTENANCE_MODE: false,
  ZERO_COST_MODE: true, // Strict zero-cost mode: blocks all paid external AI API calls
  ZERO_COST_LOCKED: true, // Prevents fallback or retry calls against billed cloud models
  DISABLE_ELEVENLABS: true, // Completely disconnect ElevenLabs to prevent billing
};
