const LEGACY_EMOJI_KEYS = new Set([
  'thumbsup',
  'thumbsdown',
  'heart',
  'laugh',
  'surprised',
  'sad',
  'eyes',
  'fire',
  'check',
  'rocket',
  'clap',
  'thinking',
  'hundred',
  'pray',
  'party',
  'plus_one',
])

// Composed emojis (ZWJ sequences, skin-tone modifiers) can be up to ~14 chars
// in JS string length. 32 is a safe upper bound that rejects pasted text.
// Allowed: pictographic glyphs, emoji modifiers/components, ZWJ (U+200D),
// variation selector-16 (U+FE0F).
// eslint-disable-next-line no-misleading-character-class
const EMOJI_GLYPH_RE = /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Emoji_Component}‍️]+$/u
// Must contain a pictographic char OR a keycap-enclosing mark (U+20E3) so that
// keycap emojis like "1️⃣" pass while bare "1" or "#" do not.
const HAS_EMOJI_CORE_RE = /[\p{Extended_Pictographic}\u{20E3}]/u

export function isValidEmoji(emoji: unknown): emoji is string {
  if (typeof emoji !== 'string' || emoji.length === 0 || emoji.length > 32) return false
  if (LEGACY_EMOJI_KEYS.has(emoji)) return true
  return EMOJI_GLYPH_RE.test(emoji) && HAS_EMOJI_CORE_RE.test(emoji)
}
