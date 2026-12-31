// Counts this visit at my own small service (github.com/malikdurmus/visitor-stats), without cookies and without storing
// who it was.
function count() {
  const visit = new URLSearchParams({
    path: location.pathname,
    from: new URLSearchParams(location.search).get('from') ?? '', // links with a name, such as malikdurmus.live/?from=cv
    referrer: document.referrer && new URL(document.referrer).hostname,
  });
  // no-cors: the answer is empty, so this page does not need to read it. The cookie is only in my own browser, where it
  // says that my visits do not count.
  fetch(`https://stats.malikdurmus.live/visit?${visit}`, { method: 'POST', mode: 'no-cors', credentials: 'include', keepalive: true }).catch(() => {});
}

// Not while I work on the page on my computer, and not when a browser only loads it in advance.
if (location.hostname === 'malikdurmus.live') {
  if (document.prerendering) document.addEventListener('prerenderingchange', count, { once: true });
  else count();
}
