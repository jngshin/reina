// Fetches a game's code from the page (packed like the rest) the first time it's played.
export const late = (file) => parent.reinaStart.text(file).then((code) => import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))));
