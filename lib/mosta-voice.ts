export type MostaRegion = 'eg' | 'sa' | 'global';
export type MostaPersona = 'auto' | 'man' | 'woman' | 'young';
export function detectMostaRegion(): MostaRegion {
  if (typeof navigator === 'undefined') return 'eg';
  const locale = `${navigator.language} ${Intl.DateTimeFormat().resolvedOptions().timeZone}`.toLowerCase();
  return /sa-|riyadh|jeddah/.test(locale) ? 'sa' : /ar-eg|cairo/.test(locale) ? 'eg' : 'global';
}
export function speakMosta(text: string, region: MostaRegion, persona: MostaPersona, boundary?: () => void) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = region === 'sa' ? 'ar-SA' : region === 'eg' ? 'ar-EG' : 'ar';
  utterance.pitch = persona === 'man' ? 0.86 : persona === 'young' ? 1.18 : persona === 'woman' ? 1.08 : 1;
  utterance.rate = persona === 'young' ? 1.02 : 0.94;
  const voices = window.speechSynthesis.getVoices();
  const regional = voices.filter(v => v.lang.toLowerCase() === utterance.lang.toLowerCase());
  const hint = persona === 'woman' ? /female|woman|zira|salma|layla|amira/i : persona === 'man' ? /male|man|hoda|tariq|naayf/i : /child|young|kid/i;
  utterance.voice = regional.find(v => hint.test(v.name)) || regional[0] || voices.find(v => v.lang.toLowerCase().startsWith('ar')) || null;
  utterance.onboundary = boundary ?? null;
  window.speechSynthesis.speak(utterance);
  return true;
}
