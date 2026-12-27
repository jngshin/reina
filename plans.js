// What the model is asked to keep the list of plans (followups.js). In a file of its own so that the glasses fetch it only
// when a plan comes up.
const DAY=864e5;
export const planAsk=async(L,talk,now,stamp)=>`You keep a short list of things a person told their friend Reina they are about to do, so that Reina can ask how it went afterwards. The time now is ${stamp(now)}. The coming days: ${[1,2,3,4,5,6,7].map(n=>stamp(now+n*DAY).slice(0,14)).join(', ')}.

The list so far: ${L.length?L.map(p=>`\n${p.id}. ${p.what} (starts ${stamp(p.start)}, over by ${stamp(p.end)}; ${p.state==='asked'?'Reina has asked':p.state==='told'?'done, they already said how it went':p.state==='off'?'dropped':'not asked yet'})`).join(''):'empty'}

The latest talk:
${talk}

add: new things THEY said they are really going to do, are doing now or are just leaving for, that a friend would want to ask about afterwards: an exam, an interview, a race or a run for time, a game, a party, a date, a trip, a performance, a doctor's appointment, a hard talk. Not everyday things (food, chores, showers, sleep, an ordinary drive, an ordinary work day, games played with Reina), not wishes, maybes or things already finished, nothing of Reina's own, and nothing that is already on the list in other words, finished ones included, unless they make clear it hasn't happened yet after all. Usually this is empty.
 what: a few words, as a friend would say it, with their goal if they gave one ("their one mile run, going for a personal best").
 start and end: like 2026-05-01T14:30, your best guess of when it starts and when it will really be over. A mile run takes 15 minutes with the warm-up, an exam 2 hours, an evening party ends around midnight. If they gave no time, use a sensible one for that day. A weekday by its name ("Tuesday at three") means the next one that is still ahead, never today, unless they say it is today.
 ask: the one short question a friend would ask afterwards, about the thing that matters most, using only what THEY said and never one of Reina's jokes ("What time did you get?", "How did the chemistry exam go?").
 gentle: true if it may be painful or frightening (surgery, a funeral, test results, a breakup talk).
update: one entry for each thing on the list whose state changed or whose time moved, with the new start and end (empty if they stay the same). state: "told" if they have said how it went; "off" if it was called off, they skipped it, or they don't want to talk about it; "asked" if Reina has now asked how it went and they haven't said yet; "open" if it is still to be asked about, also when Reina asked too early and they say it hasn't happened yet (then give the new start and end). Leave out everything that didn't change.`;
