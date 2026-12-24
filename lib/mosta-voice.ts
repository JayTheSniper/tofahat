export type MostaRegion = 'eg' | 'sa' | 'global';
export type MostaPersona = 'auto' | 'man' | 'woman' | 'young';
export type MostaWelcomeMemory = { name?: string; gender?: 'man' | 'woman'; ageGroup?: 'young' | 'adult'; lastVisitTimestamp?: number };
export function detectMostaRegion(): MostaRegion {
  if (typeof navigator === 'undefined') return 'eg';
  const locale = `${navigator.language} ${Intl.DateTimeFormat().resolvedOptions().timeZone}`.toLowerCase();
  return /sa-|riyadh|jeddah/.test(locale) ? 'sa' : /ar-eg|cairo/.test(locale) ? 'eg' : 'global';
}
export function welcomeBackMessage(memory: MostaWelcomeMemory, region: MostaRegion, returning: boolean) {
  const name = memory.name?.trim();
  if (!returning) return region === 'sa' && memory.gender === 'woman' ? `السلام عليكم${name ? ` يا ${name}` : ''}، أنا موستا من فوموديل. قولي لي وش الجهاز اللي تبينه وميزانيتك.` : `السلام عليكم${name ? ` يا ${name}` : ''}، أنا موستا من فوموديل. اكتب لي الجهاز اللي تبيه وميزانيتك!`;
  if (memory.ageGroup === 'young') return `أهلاً${name ? ` يا ${name}` : ''} من جديد! موستا هنا تساعدك تختار اللي يناسبك.`;
  if (region === 'sa') return memory.gender === 'woman' ? `يا هلا${name ? ` يا ${name}` : ''}، نورتينا من جديد! قولي لي وش تبين وموستا تساعدك تختارين اللي يناسبك.` : `يا هلا${name ? ` يا ${name}` : ''}، نورت من جديد! قل لي وش تدور عليه وموستا تساعدك.`;
  return memory.gender === 'woman' ? `أهلاً${name ? ` يا ${name}` : ''}، نورتينا من جديد! قولي لي محتاجة إيه وموستا تساعدك تلاقيه.` : `أهلاً${name ? ` يا ${name}` : ''}، نورتنا من جديد! قول لي بتدور على إيه وموستا تساعدك.`;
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
