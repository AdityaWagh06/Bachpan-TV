// Self-check: every video ID is unique, well-formed and embeddable (oEmbed 200). Run: node verify.mjs
import fs from 'fs';
const { channels } = JSON.parse(fs.readFileSync(new URL('./videos.json', import.meta.url)));
const vids = channels.flatMap(c => c.videos);
const ids = vids.map(v => v.youtubeId);
let bad = 0;
if (new Set(ids).size !== ids.length) { console.log('Duplicate IDs'); bad++; }
for (const v of vids) {
  if (!/^[\w-]{11}$/.test(v.youtubeId) || !v.show || !v.title || !v.caption) { console.log('Malformed', v); bad++; continue; }
  const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${v.youtubeId}&format=json`);
  if (r.status !== 200) { console.log(r.status, v.youtubeId, v.show); bad++; }
}
console.log(`${vids.length} videos, ${new Set(vids.map(v => v.show)).size} shows, ${channels.length} channels, ${bad} problems`);
process.exit(bad ? 1 : 0);
