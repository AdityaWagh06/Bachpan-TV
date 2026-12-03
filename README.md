# Did We Forget Our Favourites?

An old CRT TV that plays the shows Indian kids grew up on (2000s–2010s). It starts muted on "Nostalgia Hits"; one tap turns sound on.
Plain HTML/CSS/JS, no build step, no backend, no cookies. Visitor count via Vercel Web Analytics (cookieless). Every video is a YouTube embed (youtube-nocookie.com).

- `videos.json`: all channels and videos (show, title, youtubeId, years, caption). Edit this to add shows.
- `node verify.mjs`: checks every ID is unique and embeddable (YouTube oEmbed returns 200). Run it before each deploy.
- Run locally: `python -m http.server 5173` then open http://127.0.0.1:5173 (it needs a server because it fetches `videos.json`).
- Controls: ↑/↓ channel, → next show, ← previous, 1–7 channel, M mute, S surprise, P power. Share a channel with `#<channel>-<show>`, e.g. `/#1-2`.
- Support link (Razorpay.me) is on the navbar button in `index.html`; the footer button copies it.

## Deploy (free)
Netlify Drop: drag this folder onto https://app.netlify.com/drop. Done.
Vercel: `npx vercel` in this folder (framework "Other", no build command, output dir `.`), or push to GitHub and import the repo.

Visitor count: in the Vercel project open Analytics → Enable, then redeploy. Numbers show on that Analytics tab.
