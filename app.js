const $ = id => document.getElementById(id);
let wantId, channels = [], ch = 0, pos = [], player = null, playerReady = false, on = false, muted = true, osdTimer, errStreak = 0;

// ---------- static noise + click sound (generated, no audio files) ----------
const canvas = $('static'), ctx = canvas.getContext('2d');
let noiseUntil = 0, audio;
function drawNoise() {
  const img = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (performance.now() < noiseUntil) requestAnimationFrame(drawNoise);
  else canvas.classList.remove('on');
}
function staticBurst(ms = 450) {
  const running = performance.now() < noiseUntil;
  noiseUntil = performance.now() + ms;
  canvas.classList.add('on');
  if (!running) drawNoise();
  if (muted) return; // browsers block sound before the first tap anyway
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime, len = ms / 1000;
    const buf = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = audio.createBufferSource(), gain = audio.createGain();
    src.buffer = buf;
    gain.gain.setValueAtTime(0.12, t); gain.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(gain).connect(audio.destination); src.start(t);
    const click = audio.createOscillator(), cg = audio.createGain();
    click.type = 'square'; click.frequency.value = 1800;
    cg.gain.setValueAtTime(0.25, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    click.connect(cg).connect(audio.destination); click.start(t); click.stop(t + 0.04);
  } catch { /* no audio: fine */ }
}

// ---------- screen text, caption, cards ----------
function showOsd(text) {
  const c = channels[ch], v = c.videos[pos[ch]];
  $('osdCh').textContent = 'CH ' + String(c.num).padStart(2, '0');
  $('osdShow').textContent = text ?? `${v.show} — ${v.title}`;
  document.querySelector('.osd').classList.add('show');
  clearTimeout(osdTimer);
  osdTimer = setTimeout(() => document.querySelector('.osd').classList.remove('show'), 4000);
}
function render() {
  const c = channels[ch], v = c.videos[pos[ch]];
  $('display').textContent = `CH ${String(c.num).padStart(2, '0')}`;
  $('caption').textContent = `“${v.caption}” · ${v.show} (${v.years})`;
  document.querySelectorAll('#keys button').forEach(b => {
    const on = +b.dataset.ch === c.num;
    b.classList.toggle('active', on);
    if (on) $('keys').scrollTo({ left: b.offsetLeft - $('keys').offsetLeft - 8, behavior: 'smooth' });
  });
  document.querySelectorAll('.card').forEach(b => {
    const now = b.dataset.id === v.youtubeId;
    b.classList.toggle('playing', now);
    const row = b.parentElement;
    if (now && row.classList.contains('row')) row.scrollTo({ left: b.offsetLeft - row.offsetLeft - 4, behavior: 'smooth' });
  });
  history.replaceState(null, '', `#${c.num}-${pos[ch] + 1}`);
}
function card(v, ci, vi) {
  const b = document.createElement('button');
  b.className = 'card';
  b.dataset.id = v.youtubeId;
  b.innerHTML = `<img loading="lazy" alt="" src="https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg"><b></b><small></small>`;
  b.querySelector('b').textContent = v.show;
  b.querySelector('small').textContent = v.title;
  b.onclick = () => { unmute(); tune(ci, vi); $('screen').scrollIntoView({ block: 'center' }); };
  return b;
}
// Wraps a card row with arrow buttons, edge fades and a thin progress line (no scrollbar)
function rail(row) {
  const wrap = document.createElement('div'), track = document.createElement('div');
  wrap.className = 'rail';
  track.className = 'rail-track';
  track.innerHTML = '<i></i>';
  const btn = (cls, label, dir) => {
    const b = document.createElement('button');
    b.className = 'rail-btn ' + cls; b.ariaLabel = label; b.textContent = dir > 0 ? '→' : '←';
    b.onclick = () => row.scrollBy({ left: dir * row.clientWidth * 0.85, behavior: 'smooth' });
    return b;
  };
  const update = () => {
    const max = row.scrollWidth - row.clientWidth;
    wrap.classList.toggle('mid', row.scrollLeft > 4 && row.scrollLeft < max - 4);
    wrap.classList.toggle('end', max > 0 && row.scrollLeft >= max - 4);
    const bar = track.firstChild;
    bar.style.width = (row.clientWidth / row.scrollWidth * 100) + '%';
    bar.style.marginLeft = (row.scrollLeft / row.scrollWidth * 100) + '%';
  };
  row.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  requestAnimationFrame(update);
  wrap.append(btn('prev', 'Scroll left', -1), row, btn('next', 'Scroll right', 1));
  const frag = document.createDocumentFragment();
  frag.append(wrap, track);
  return frag;
}
function buildCards() {
  channels[0].videos.forEach((v, vi) => $('hits').append(card(v, 0, vi)));
  channels.slice(1).forEach((c, i) => {
    const h = document.createElement('h3'), row = document.createElement('div');
    h.innerHTML = `<b>CH ${String(c.num).padStart(2, "0")}</b>`;
    h.append(c.name);
    row.className = 'cards row';
    c.videos.forEach((v, vi) => row.append(card(v, i + 1, vi)));
    $('more').append(h, rail(row));
  });
  channels.forEach(c => {
    const b = document.createElement('button');
    b.innerHTML = `<b>${String(c.num).padStart(2, '0')}</b> `; b.append(c.name); b.dataset.ch = c.num; b.title = c.name;
    b.onclick = () => { unmute(); tune(c.num - 1, pos[c.num - 1]); };
    $('keys').append(b);
  });
}

// ---------- YouTube player ----------
function loadYT() {
  return new Promise(res => {
    window.onYouTubeIframeAPIReady = res;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.append(s);
  });
}
async function play(id) {
  wantId = id;
  if (player) { if (playerReady) player.loadVideoById(id); return; }
  if (!window.YT?.Player) await loadYT();
  player = new YT.Player('player', {
    host: 'https://www.youtube-nocookie.com',
    videoId: id,
    playerVars: { autoplay: 1, mute: muted ? 1 : 0, playsinline: 1, rel: 0, modestbranding: 1 },
    events: {
      onReady: e => { playerReady = true; muted ? e.target.mute() : e.target.unMute(); e.target.playVideo();
        if (e.target.getVideoData().video_id !== wantId) e.target.loadVideoById(wantId); // user picked another show while loading
      },
      onStateChange: e => {
        if (e.data === YT.PlayerState.PLAYING) errStreak = 0;
        if (e.data === YT.PlayerState.ENDED) flip(1);
      },
      // Video removed / embedding disabled / region blocked → "NO SIGNAL", then next show
      onError: () => {
        if (++errStreak > 5) return showOsd('NO SIGNAL · try another channel');
        showOsd('NO SIGNAL'); staticBurst(900);
        setTimeout(() => flip(1), 900);
      },
    },
  });
}

// ---------- controls ----------
function tune(ci, vi = pos[ci]) {
  ch = (ci + channels.length) % channels.length;
  pos[ch] = (vi + channels[ch].videos.length) % channels[ch].videos.length;
  if (!on) return power(); // any button turns the TV on
  render();
  staticBurst();
  showOsd();
  play(channels[ch].videos[pos[ch]].youtubeId);
}
const flip = d => tune(ch, pos[ch] + d);
function surprise() {
  let ci, vi;
  do { ci = Math.floor(Math.random() * channels.length); vi = Math.floor(Math.random() * channels[ci].videos.length); }
  while (ci === ch && vi === pos[ch]);
  tune(ci, vi);
}
function setMuted(m) {
  muted = m;
  $('sound').hidden = !muted || !on;
  $('btnMute').textContent = muted ? '🔇' : '🔊';
  if (!playerReady) return;
  if (muted) player.mute();
  else { player.unMute(); player.setVolume(100); player.playVideo(); }
}
const unmute = () => muted && setMuted(false);
function power() {
  on = !on;
  $('led').classList.toggle('on', on);
  $('powerOn').hidden = on;
  $('sound').hidden = !on || !muted;
  if (on) tune(ch);
  else if (playerReady) player.stopVideo();
}

$('sound').onclick = unmute;
$('btnMute').onclick = () => setMuted(!muted);
$('powerOn').onclick = () => { unmute(); power(); };
$('btnPower').onclick = power;
$('chUp').onclick = () => { unmute(); tune(ch + 1); };
$('chDown').onclick = () => { unmute(); tune(ch - 1); };
$('flip').onclick = () => { unmute(); flip(1); };
$('surprise').onclick = () => { unmute(); surprise(); };
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'ArrowUp') tune(ch + 1);
  else if (k === 'ArrowDown') tune(ch - 1);
  else if (k === 'ArrowRight') flip(1);
  else if (k === 'ArrowLeft') flip(-1);
  else if (k >= '1' && k <= String(channels.length)) tune(+k - 1);
  else if (k === 's' || k === 'S') surprise();
  else if (k === 'p' || k === 'P') return power();
  else if (k === 'm' || k === 'M') return setMuted(!muted);
  else return;
  e.preventDefault();
  unmute();
});
$('coffee2').href = $('coffee').href; // one link to edit, in the navbar

// ---------- boot: the TV is already on, muted, playing Nostalgia Hits ----------
fetch('videos.json', { cache: 'no-cache' }).then(r => r.json()).then(data => {
  channels = data.channels;
  pos = channels.map(() => 0);
  const m = location.hash.match(/^#(\d+)-(\d+)$/); // shareable link like #1-2
  const ci = m ? channels.findIndex(c => c.num === +m[1]) : -1;
  if (ci >= 0) { ch = ci; pos[ci] = Math.min(Math.max(+m[2] - 1, 0), channels[ci].videos.length - 1); }
  buildCards();
  power();
});
