// Keys and memory from the phone, read off its screen with the camera (handover.js). Fetched only when she needs linking.
// o: { base, V, had, done(first) }; gives back { go } for the pinch.
export function startLink({ base, V, had, done }) {
  const box = document.querySelector('#link'), text = document.querySelector('#linkText'), video = document.querySelector('#linkView');
  const say = (t) => { text.textContent = t; }; let busy = false;
  box.hidden = false; say('On your phone or computer, open jngshin.github.io/reina/lens/pair.html. Then pinch here and look at the moving code.');
  const go = async () => {
    if (busy) return; busy = true;
    try {
      say('Opening the camera…'); const { receive } = await import(`${base}handover.js?v=${V}`);
      const first = !had(); await receive(video, (n, of) => say(n ? `Keep looking at the code: ${n} of ${of}` : 'Look at the code, about a forearm away.'));
      if (first && had()) { location.reload(); return; } box.hidden = true; done();
    } catch (e) { say(e.name === 'NotAllowedError' ? 'She needs the camera once to read the code. Allow it, then pinch to try again.' : e.name === 'NotFoundError' ? 'This page can’t reach the camera. On the glasses that means Developer Mode is off, or the glasses software is older than version 131.' : `${e.message}. Pinch to try again.`); }
    busy = false;
  };
  box.onclick = go; return { go };
}
