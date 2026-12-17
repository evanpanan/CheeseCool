/**
 * Also embedded in the sandboxed graph. Keep this function self-contained.
 * Real mouse movement arms a target. Scrolling or replacing a row under a
 * stationary cursor must never start navigation.
 */
export function onMouseRest(
  root: HTMLElement,
  selector: string,
  delay: number,
  activate: (target: HTMLElement, x: number, y: number) => void | (() => void),
) {
  const doc = root.ownerDocument, win = doc.defaultView!;
  const controller = new win.AbortController();
  const signal = controller.signal;
  let target: HTMLElement | null = null;
  let timer: number | undefined, startX = 0, startY = 0;
  let dismiss: void | (() => void);

  function reset(event?: Event) {
    if (dismiss && event instanceof win.KeyboardEvent && event.key === 'Escape') event.stopPropagation();
    win.clearTimeout(timer);
    timer = undefined;
    target = null;
    if (dismiss) dismiss();
    dismiss = undefined;
  }

  root.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || event.buttons || win.innerWidth <= 650) return reset();
    const next = (event.target as Element).closest<HTMLElement>(selector);
    if (!next || !root.contains(next) || next.matches(':disabled')) return reset();
    const {clientX: x, clientY: y} = event;
    // Ignore small hand tremors, but don't switch mid-flight across a wide row.
    if (next === target && (timer === undefined || Math.hypot(x - startX, y - startY) < 8)) return;
    reset();
    target = next;
    startX = x;
    startY = y;
    timer = win.setTimeout(() => {
      timer = undefined;
      if (!root.contains(next) || !next.isConnected || next.closest('[hidden],:disabled') || win.innerWidth <= 650) return;
      if (doc.elementFromPoint && !next.contains(doc.elementFromPoint(x, y))) return;
      dismiss = activate(next, x, y);
    }, delay);
  }, {signal});
  root.addEventListener('pointerout', event => {
    if (target && (!(event.relatedTarget instanceof win.Node) || !target.contains(event.relatedTarget))) reset();
  }, {signal});
  for (const name of ['pointerdown', 'pointercancel', 'keydown', 'scroll', 'wheel', 'visibilitychange', 'cheesecool:dismiss-hover']) {
    doc.addEventListener(name, reset, {signal, capture: true, passive: true});
  }
  win.addEventListener('blur', reset, {signal});
  win.addEventListener('resize', reset, {signal});
  return () => { reset(); controller.abort(); };
}
