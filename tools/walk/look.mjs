// What a person would call broken, read from the page itself.
export const look = () => {
  const out = [], vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 3 && r.height > 3 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05; };
  const name = (e) => `<${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''}>`;
  for (const i of document.images) if (vis(i) && i.complete && !i.naturalWidth) out.push(`picture does not load: ${i.currentSrc || i.src}`);
  for (const e of document.querySelectorAll('a,button')) {
    if (!vis(e) || e.closest('[aria-hidden=true]')) continue;
    const own = getComputedStyle(e);
    const painted = e.innerText.trim() || [...e.querySelectorAll('img,svg,canvas,picture,i,span')].some((c) => { const r = c.getBoundingClientRect(); return r.width > 3 && r.height >= 1 && getComputedStyle(c).display !== 'none' && getComputedStyle(c).visibility !== 'hidden' && (c.tagName !== 'SPAN' && c.tagName !== 'I' || getComputedStyle(c).backgroundImage !== 'none' || getComputedStyle(c).backgroundColor !== 'rgba(0, 0, 0, 0)' || getComputedStyle(c, '::before').content !== 'none'); })
      || own.backgroundImage !== 'none' || getComputedStyle(e, '::before').content !== 'none' || getComputedStyle(e, '::after').content !== 'none';
    const r = e.getBoundingClientRect();
    const dot = r.width < 18 && r.height < 18 && e.getAttribute('aria-label'); // the small dots of a photo row
    if (!painted && !dot && r.width < 400 && (own.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(own.borderTopWidth) > 0)) out.push(`button with nothing in it: ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const over = document.documentElement.scrollWidth - innerWidth; if (over > 2) out.push(`page moves sideways by ${over} px`);
  if (/undefined|\[object Object\]|NaN|\{\{/.test(document.body.innerText)) out.push('code showing in the text');
  if (document.body.innerText.trim().length < 80) out.push('page is almost empty');
  return [...new Set(out)];
};
