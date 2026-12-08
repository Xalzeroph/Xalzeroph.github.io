const mark = document.querySelector('#heroMark');
const viewport = mark.parentElement;
const motion = matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)');
let frame = 0;
let x, y;

function reset() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  mark.style.removeProperty('--rx');
  mark.style.removeProperty('--ry');
}

viewport.addEventListener('pointermove', event => {
  if (!motion.matches) return;
  x = event.clientX;
  y = event.clientY;
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const { left, top, width, height } = viewport.getBoundingClientRect();
    mark.style.setProperty('--ry', ((x - left - width / 2) / width * 7) + 'deg');
    mark.style.setProperty('--rx', ((y - top - height / 2) / height * -7) + 'deg');
  });
}, { passive: true });
viewport.addEventListener('pointerleave', reset);
motion.addEventListener('change', reset);
