/**
 * Normalise and cap all free-text input. React escapes output by default and
 * the API never returns HTML, so this is defence-in-depth rather than a
 * substitute for context-aware output encoding.
 */
export function cleanText(value, maxLength = 200) {
  return String(value ?? "")
    .normalize("NFKC")
    // eslint-disable-next-line no-control-regex -- strip control characters from free text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, maxLength);
}

export function cleanMultiline(value, maxLength = 500) {
  return String(value ?? "")
    .normalize("NFKC")
    // eslint-disable-next-line no-control-regex -- strip control characters from free text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, maxLength);
}

export const normaliseEmail = (value) => cleanText(value, 254).toLowerCase();

export const normaliseIfsc = (value) =>
  cleanText(value, 11)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

export const normaliseAccount = (value) =>
  cleanText(value, 34).replace(/[\s-]+/g, "");

export const normaliseMobile = (value) => {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
};
