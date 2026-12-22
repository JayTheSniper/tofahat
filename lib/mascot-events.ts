/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
export type MascotEvent='start'|'bid'|'overtime'|'end'|'win'|'ring'|'countdown';
export const MASCOT_EVENT='fomodeal-mascot-event';
export const OPEN_COPILOT='fomodeal-open-copilot';
export function reactMascot(event:MascotEvent){
 if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(MASCOT_EVENT,{detail:event}));
}
export function openCopilot(){
 if(typeof window!=='undefined')window.dispatchEvent(new Event(OPEN_COPILOT));
}
