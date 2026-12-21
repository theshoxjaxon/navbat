// Shared by the register page and POST /api/auth/register, so both apply the same rule.
// Strong = not a common pattern AND (15+ characters OR 3+ different words).

const COMMON = [
  "password", "parol", "qwerty", "letmein", "welcome", "admin", "iloveyou", "navbat",
  "abc123", "monkey", "dragon", "football", "sunshine", "princess", "master", "login", "secret",
];
const RUNS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "01234567890", "abcdefghijklmnopqrstuvwxyz"];

/**
 * @param {string} lower
 * @param {string[]} words
 */
function isCommonPattern(lower, words) {
  const compact = lower.replace(/[^\p{L}\p{N}]/gu, "");
  if (!compact) return true;
  if (COMMON.some((w) => compact.includes(w))) return true;
  if (/^\d+$/.test(compact)) return true; // digits only
  if (/(.)\1{3,}/u.test(compact)) return true; // aaaa, 1111
  for (let i = 0; i + 4 <= compact.length; i++) {
    const chunk = compact.slice(i, i + 4);
    const rev = [...chunk].reverse().join("");
    if (RUNS.some((r) => r.includes(chunk) || r.includes(rev))) return true; // 1234, qwer, dcba
  }
  if (words.length >= 2 && new Set(words).size < words.length) return true; // dog dog dog
  // One or two words + digits/symbols, e.g. "Summer2024!"
  if (new Set(words).size < 3 && /^\p{L}+\d+[^\p{L}\p{N}]*$/u.test(lower.trim())) return true;
  return false;
}

/**
 * @param {unknown} password
 * @returns {{ level: "empty" | "weak" | "common" | "strong", hint: string, thrown: string }}
 */
export function checkPassword(password) {
  const pw = typeof password === "string" ? password : "";
  if (!pw) return { level: "empty", hint: "15+ characters, like 3 words.", thrown: "" };

  const lower = pw.toLowerCase();
  const words = lower.match(/\p{L}{2,}/gu) ?? [];
  const unique = new Set(words).size;

  if (isCommonPattern(lower, words))
    return {
      level: "common",
      hint: "Common pattern. Length beats symbols.",
      thrown: "Thrown out: too common. Try 3 or 4 words.",
    };
  if (pw.length >= 15 || unique >= 3)
    return { level: "strong", hint: "Strong. Long beats clever.", thrown: "" };

  const need = Math.max(1, 3 - unique);
  return {
    level: "weak",
    hint: `Weak. Add ${need} more word${need === 1 ? "" : "s"}.`,
    thrown: "Thrown out: too short. Try 3 or 4 words.",
  };
}
