// Some stored names and messages carry emoji, which the interface does not use
export const withoutEmoji = (text = '') =>
  String(text).replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]+\s*/gu, '').trim();

// Offers are stored in capitals. "FLAT ₹150 OFF" reads better as "Flat ₹150 off".
export function offerText(offer = '') {
  const text = withoutEmoji(offer);
  const sentence = text === text.toUpperCase() ? text.toLowerCase() : text.replace(/\bOFF\b/g, 'off');
  return sentence.replace(/[a-z]/i, c => c.toUpperCase());
}
