// Animates a copy of the product photo flying into the bag icon in the header,
// then makes the bag icon "bump". Falls back to just the bump if motion is reduced.
export function flyToBag(sourceEl) {
  const target = [...document.querySelectorAll('[data-bag-target]')].find(
    (el) => el.getBoundingClientRect().width > 0
  );
  const bump = () => {
    if (!target) return;
    target.classList.remove('is-bumping');
    void target.offsetWidth; // restart the animation
    target.classList.add('is-bumping');
  };

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!sourceEl || !target || reduce || !sourceEl.animate) {
    bump();
    return;
  }

  const from = sourceEl.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const size = Math.min(from.width, from.height, 220);
  const clone = sourceEl.cloneNode(true);
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${from.left + (from.width - size) / 2}px`,
    top: `${from.top + (from.height - size) / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    objectFit: 'cover',
    borderRadius: '24px',
    zIndex: 200,
    pointerEvents: 'none',
    margin: 0,
    opacity: 1,
    transform: 'none',
    boxShadow: '0 20px 40px -12px rgba(0,0,0,0.35)',
  });
  document.body.appendChild(clone);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const animation = clone.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1, borderRadius: '24px' },
      {
        transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 60}px) scale(0.45)`,
        opacity: 1,
        borderRadius: '50%',
        offset: 0.55,
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(0.08)`,
        opacity: 0.4,
        borderRadius: '50%',
      },
    ],
    { duration: 850, easing: 'cubic-bezier(0.55, 0, 0.3, 1)' }
  );
  animation.onfinish = () => {
    clone.remove();
    bump();
  };
}
