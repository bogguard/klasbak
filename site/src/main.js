// Small touches; the page works fully without this script.
document.documentElement.classList.add('js');

// A border under the header once the page scrolls.
// (Not called "top": in a classic script that clashes with window.top.)
const header = document.querySelector('.top');
const onScroll = () => header?.classList.toggle('scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Sections fade in as they come into view.
const reveal = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        reveal.unobserve(entry.target);
      }
    }
  },
  { rootMargin: '0px 0px -10% 0px' },
);
for (const el of document.querySelectorAll('.feature, .card, .privacy li, .steps li, .price')) {
  el.classList.add('reveal');
  reveal.observe(el);
}

// The webinar loads from YouTube (privacy-enhanced mode) only after a click.
for (const button of document.querySelectorAll('button[data-youtube]')) {
  button.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(button.dataset.youtube)}?autoplay=1&rel=0`;
    frame.title = button.dataset.title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    button.replaceWith(frame);
    frame.focus();
  });
}

// The guide: print button, copying the letter, and the current chapter in the contents.
document.querySelector('.print')?.addEventListener('click', () => window.print());

for (const button of document.querySelectorAll('button[data-copy]')) {
  button.addEventListener('click', async () => {
    const text = document.getElementById(button.dataset.copy)?.textContent ?? '';
    const label = button.querySelector('span');
    try {
      await navigator.clipboard.writeText(text);
      const before = label.textContent;
      label.textContent = button.dataset.copied;
      setTimeout(() => (label.textContent = before), 2000);
    } catch {
      // No clipboard (an old browser or a blocked permission): the text can still be selected.
    }
  });
}

// The chapter in view is the last one whose top has passed a third of the screen.
const tocLinks = [...document.querySelectorAll('.toc a')];
const chapters = tocLinks.map((a) => document.getElementById(a.getAttribute('href').slice(1)));
let pending = false;
const markChapter = () => {
  pending = false;
  const line = window.innerHeight / 3;
  let current = -1;
  chapters.forEach((chapter, i) => {
    if (chapter && chapter.getBoundingClientRect().top <= line) current = i;
  });
  tocLinks.forEach((a, i) => {
    if (i === current) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
};
if (tocLinks.length) {
  window.addEventListener(
    'scroll',
    () => {
      if (!pending) {
        pending = true;
        requestAnimationFrame(markChapter);
      }
    },
    { passive: true },
  );
  markChapter();
}
