// She never swears (Shin, Dec 26 2026). The persona says so; this catches the slips, in her text and her voice, without a call.
const up=(m,x)=>/^[A-Z]/.test(m)?x[0].toUpperCase()+x.slice(1):x;
const SWEARS=[
 [/\b(what|who|where|why|how|when) (?:in )?the (?:fuck|hell)\b/gi,'$1 on earth'],[/\b(?:holy|oh) (?:shit|fuck)\b/gi,'good lord'],[/\b(give|gave|giving) (?:a|two) (?:fucking |flying )?(?:shits?|fucks?|damn)\b/gi,(m,v)=>({give:'care',gave:'cared',giving:'caring'})[v.toLowerCase()]],
 [/\bfuck(ed|s|ing)? up\b/gi,'mess$1 up'],[/\bfuck (?:it|that|this)\b/gi,'forget it'],[/\bas (?:hell|fuck|shit)\b/gi,'as anything'],[/\b(?:hell|fuck) (yeah|yes|no)\b/gi,'$1'],[/\bpain in the ass\b/gi,'pain in the neck'],[/\bbad-?ass\b/gi,'formidable'],[/\b(?:(?:smart|dumb|jack)-?ass|asshole|bitch)\b/gi,'menace'],
 [/\bbullshit\b/gi,'nonsense'],[/\bshitty\b/gi,'awful'],[/\bshit\b/gi,'mess'],[/,? (?:goddamn|dammit|damn it)\b(?! \w)/gi,''],
 [/\b(a) (?:fucking|goddamn|damn) (?=[aeiou])/gi,'$1n '],[/\b(?:mother)?(?:fucking|goddamn|damn) (?=\w)/gi,''],[/(^|[.!?…]\s+)(?:damn|fuck)(?=\s*[,.!?…])/gi,'$1Ugh'],[/\b(?:goddamn|dammit|(?:mother)?fuck(?:er|ers|ing|ed)?)\b/gi,'']];
const ANY=/fuck|shit|damn|\bhell\b|bitch|\w*ass(hole)?\b/i;
export function unswear(t){
 if(!t||!ANY.test(t))return t;let o=t;
 for(const [re,to] of SWEARS)o=o.replace(re,(m,...a)=>up(m,typeof to==='function'?to(m,...a):to.replace(/\$1/g,typeof a[0]==='string'?a[0]:'')||' ').replace(/^ $/,''));
 return o===t?t:o.replace(/ {2,}/g,' ').replace(/ +([.,!?…])/g,'$1').trim().replace(/(^|[.!?…]\s+)([a-z])/g,(m,a,b,i)=>/\.\.\.\s*$|…\s*$/.test(a)?m:a+b.toUpperCase());
}
