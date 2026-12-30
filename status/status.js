// The status page: does Orbiter answer, how often was it down, and which of its parts last worked when.
import { askOrbiter } from '../assets/orbiter-status.js';

const PARTS = {
  SPACE_TRACK: ['Orbits of all objects', 'Space-Track.org, every 6 hours'],
  SUPPLEMENTAL: ['Orbits from satellite operators', 'CelesTrak, every 6 hours'],
  SATCAT: ['Names, owners and launch dates', 'CelesTrak, every day'],
  SATNOGS: ['Radio frequencies', 'SatNOGS, every day'],
  WIKIDATA: ['List of Wikipedia articles', 'Wikidata, every week'],
  SCREENING: ['Search for close approaches', 'Orbiter\'s own calculation, every night'],
  SCENES: ['List of satellite pictures', 'Earth Search and NASA, every 3 hours'],
  QUESTIONS: ['Questions about objects', 'Cloudflare Workers AI'],
};
const STATES = { OK: ['Working', 'good'], LATE: ['Late', 'warn'], PAUSED: ['Paused', 'warn'], OFF: ['Switched off', ''] };
const NO_ANSWER = {
  limited: ['warn', 'Orbiter works with limits', 'The globe loads, but the server behind it does not answer. So there are fewer objects and no danger board, pictures or accounts.'],
  offline: ['bad', 'Orbiter is offline', 'Neither the site nor its server answers.'],
};
const DAY = 86400e3;

const $ = (id) => document.getElementById(id);
const element = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const date = (iso, more) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...more });

/** "3 h ago" */
function ago(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60e3);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / 1440)} days ago`;
}

/** "2 h 30 min" */
function duration(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${Math.max(1, minutes)} min`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`;
}

/** Rounded down, so that 100 % always means "never down". */
const percent = (share) => `${Math.floor(share * 1e4 + 1e-6) / 100} %`;

function say(level, headline, summary) {
  $('dot').className = `dot ${level}`;
  // Only a change is written, because screen readers read the headline aloud each time.
  if ($('headline').textContent !== headline) $('headline').textContent = headline;
  $('summary').textContent = summary;
}

function showUptime(uptime, today) {
  $('uptime').hidden = !uptime;
  if (!uptime) return;
  $('uptime-share').textContent = `${percent(uptime.upTime)} since ${date(uptime.since, { year: 'numeric' })}`;
  const known = new Map(uptime.days.map((d) => [d.day, d.downSeconds]));
  const label = $('uptime-day');
  $('uptime-bars').replaceChildren(...Array.from({ length: 90 }, (_, i) => {
    const day = new Date(Date.parse(today) - (89 - i) * DAY).toISOString().slice(0, 10);
    const down = known.get(day);
    const bar = element('i', down == null ? '' : down === 0 ? 'good' : down < 3600 ? 'warn' : 'bad');
    bar.title = `${date(day)}: ${down == null ? 'not recorded' : down === 0 ? 'no outage' : `${duration(down)} down`}`;
    bar.onpointerenter = bar.onclick = () => { label.textContent = bar.title; };
    return bar;
  }));
  $('uptime-bars').onpointerleave = (e) => { if (e.pointerType === 'mouse') label.textContent = ''; };
  const bad = uptime.days.filter((d) => d.downSeconds > 0);
  $('uptime-bars').setAttribute('aria-label', bad.length ? `Outages: ${bad.map((d) => `${date(d.day)} ${duration(d.downSeconds)}`).join(', ')}` : 'No outages');
}

function showParts(parts, now) {
  $('parts').replaceChildren(...parts.map((part) => {
    const [name, source] = PARTS[part.id] ?? [part.id, ''];
    const [state, level] = STATES[part.state] ?? [part.state, ''];
    const row = document.createElement('tr');
    row.insertCell().append(name, element('small', '', part.state === 'PAUSED' ? 'Free answers for today are used up. Back after midnight UTC.' : source));
    const cell = row.insertCell();
    cell.className = 'state';
    cell.append(element('span', `dot ${level}`), state);
    row.append(element('td', 'time', part.lastSuccess ? ago(now - Date.parse(part.lastSuccess)) : '–'));
    return row;
  }));
}

async function refresh() {
  const { state, answer } = await askOrbiter();
  $('uptime').hidden = $('parts-section').hidden = !answer;
  if (!answer) return say(...NO_ANSWER[state]);

  const now = Date.parse(answer.checkedAt);
  const late = answer.parts.filter((part) => part.state === 'LATE').length;
  const time = new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  say(late ? 'warn' : 'good',
    late ? `Orbiter is online, ${late === 1 ? 'one part is' : `${late} parts are`} late` : 'Orbiter is online',
    `${late ? 'Some of its data is older than usual. ' : ''}Checked at ${time}. Last restart ${ago(now - Date.parse(answer.runningSince))}.`);
  showUptime(answer.uptime, answer.checkedAt.slice(0, 10));
  showParts(answer.parts, now);
}

refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
