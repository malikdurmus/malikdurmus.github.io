// Asks Orbiter how it is doing. This runs in the visitor's browser and not on Orbiter's server,
// so it also notices when that server is gone.
const SITE = 'https://orbiter.malikdurmus.live';

/**
 * { state, answer }: "online" with the answer of the server, "limited" if the site loads but its server
 * does not answer, or "offline" if nothing answers.
 */
export async function askOrbiter() {
  const first = await ask();
  if (first) return { state: 'online', answer: first };
  // An update restarts the server, so one missing answer is no outage yet.
  const [second, loads] = await Promise.all([pause(3000).then(ask), siteLoads()]);
  if (second) return { state: 'online', answer: second };
  return { state: loads ? 'limited' : 'offline', answer: null };
}

async function ask() {
  try {
    const response = await fetch(`${SITE}/api/status`, { signal: AbortSignal.timeout(6000) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** Pictures may be loaded from other sites without their permission. The time makes sure that no cache answers. */
function siteLoads() {
  return new Promise((resolve) => {
    const picture = new Image();
    picture.onload = () => resolve(true);
    picture.onerror = () => resolve(false);
    setTimeout(() => resolve(false), 8000);
    picture.src = `${SITE}/textures/earth-water.png?check=${Date.now()}`;
  });
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
