// "We're driving", "I'm in the car": like anyone riding along, she asks where you're going. Not if you already said, and once per drive.
const CAR = '(?:car|truck|van|suv|jeep|tesla|bmw|benz|uber|lyft|passenger seat)', US = "\\b(?:(?:we|you) ?(?:a|')re|i ?a?'?m|(?<!\\w )were)(?: \\w+ing(?= (?:in|on|for)\\b))?";
const IN = new RegExp([
  `${US} (?:(?:just|still|now|finally|currently|both|already|actually|back|out|here|all|also|about to|gonna|going to|go|be|start|starting) )*(?:driv(?:e|ing)\\b|in (?:the|my|our|a|an|your|his|her|(?:my|the) \\w+'s) (?:\\w+ )?${CAR}\\b|on the (?:road|freeway|highway|\\d+)\\b|on (?:a|our|the|this) (?:road ?trip|drive)\\b|(?:cruising|carpooling)\\b|behind the wheel\\b|(?:stuck )?in traffic\\b|hitting the road\\b|(?:for|on) a (?:\\w+ )?drive\\b)`,
  `^(?:(?:hey|hi|yo|ok|okay|so|reina|well|um|uh|yeah|alright|all right|just|currently|still|guess what)[ ,.!]+)*(?:driving|(?:back )?in (?:the|my|our) (?:\\w+ )?${CAR}|on the road|road ?trip)(?: (?:now|right now|again|with you|together|reina|today))*[ .!]*$`,
  `\\b(?:while|since|because|as) (?:i'?m|we'?re|i am|we are|you'?re)? ?driving\\b|\\b(?:let's|let us|wanna|want to) (?:go (?:for|on) a (?:\\w+ )?(?:drive|road ?trip)|hit the road|drive)\\b`,
  `\\b(?:got|get|getting|hopp(?:ed|ing)|hop|jump(?:ed|ing)?|climb(?:ed|ing)?)(?: back)? (?:in|into) (?:the|my|our) ${CAR}\\b|\\briding (?:shotgun|with (?:me|us))\\b|\\bbehind the wheel\\b`,
  `\\bmy (?:\\w+ )?\\w+(?: is|'s) driving(?= (?:us|me|right now|now)\\b| ?(?:[.,!]|$))`].join('|'), 'i');
// not this drive, or no drive at all
const NOT = /\bdriv\w+ (?:me|us|him|her|you|them|everyone) (?:\w+ )?(?:crazy|nuts|insane|mad|bananas|up)\b|\bdriving (?:test|school|lessons?|range|force|licen[sc]e|game|sim)\b|\b(?:not|never|don't|stopped|done|if|when|before|after|until|used to|tomorrow|tonight|yesterday|later|next (?:week|month|time|weekend)|last (?:night|week|time)|game|movie|video|song|dream)\b(?=.*\b(?:driv|car|road))|\b(?:driv\w+|car|road)\b.*\b(?:tomorrow|yesterday|later|next (?:week|month|weekend)|last (?:night|week)|tonight|in (?:a|the) (?:game|movie|dream))\b|\bin the \w+ (?:business|industry|wash)\b|\b(?:parked|sitting in the (?:driveway|garage|parking lot)|just got (?:home|here|there))\b/i;
// where to: a place, an errand, "nowhere", or their own "guess where"
const DO = '(?:ask|tell|show|talk|say|be|have|need|try|start|test|see|put|turn|drive|play|use|let|do|make|keep|listen|film|record|sing|call|give|explain)';
const TO = new RegExp(`\\b(?:driv(?:e|ing)|head(?:ed|ing)?|going|go|way|trip|road|car|route|off|taking (?:you|us|\\w+)|back|down|over|up|out|straight|traffic|run)(?: (?:back|over|down|up|out|right|straight|all the way))* (?:to|towards?|into|from) (?!${DO}\\b)\\w|\\b(?:going|heading|headed|driving|way|almost|nearly|go) (?:\\w+ )?(?:home|there|downtown|uptown|north|south|east|west|shopping|hiking|camping|surfing|skiing|bowling|swimming|nowhere)\\b|\\b(?:gonna|going to|go|to|for|get|getting|grab|grabbing|need) (?:\\w+ ){0,2}(?:food|groceries|gas|coffee|boba|lunch|dinner|breakfast|brunch|tacos|burgers|pizza|sushi|haircut)\\b|\\b(?:pick(?:ing)? (?:\\w+ ){0,3}up|picking up|drop(?:ping)? (?:\\w+ ){0,3}off|dropping off|meeting|visiting|heading for|leaving for)\\b|\\b(?:driving|cruising|riding) around\\b|\\bnowhere\\b|\\bno (?:idea|clue) where\\b|\\bwhere (?:we're|we are|are we|i'm|am i|do you think) |\\bguess where\\b|\\bdestination\\b`, 'i');
const SOON = /\b(?:tomorrow|yesterday|tonight|later|next (?:week|month|weekend|year)|last (?:night|week|month|year))\b/i, ASKED = /\bwhere(?:'re|'s)?\b[^.?!]{0,12}\b(?:we|you|this)\b[^.?!]{0,12}\b(?:going|headed|heading|off to|taking|driving)\b|\bwhere to\b|\bdestination\b/i;
const plain = (t) => (t || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
export const saysDriving = (t) => { t = plain(t); return IN.test(t) && !NOT.test(t.split(/[.?!]+/).find((s) => IN.test(s.trim())) || t); }, saysWhere = (t) => plain(t).split(/[.?!]+/).some((s) => TO.test(s) && !SOON.test(s));
// msgs is the chat, their newest message last. True when this message is the one to ask on
export function askWhere(msgs) {
  let i = msgs.length - 1; while (i >= 0 && msgs[i].role !== 'user') i--;
  if (i < 0 || !saysDriving(msgs[i].content)) return false;
  for (let k = i, n = 0; k >= 0 && n < 40; k--, n++) { // back to the last long silence: another drive, by then
    const m = msgs[k]; if (m.role === 'user' ? n < 12 && saysWhere(m.content) : ASKED.test(plain(m.content))) return false;
    if (m.gap) break;
  }
  return true;
}
const WHERE = ' You just heard that you two are in the car, on the way somewhere, and nobody told you where. Ask them, the way a friend in the passenger seat would, in a few easy words of your own, like "Oh, where are we going?" If they asked or told you something else too, take that first, briefly. It is the only question in this reply.';
export const whereNote = async (msgs) => (askWhere(msgs) ? WHERE : '');
