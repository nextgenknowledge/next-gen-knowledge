/* NextGen Knowledge: pop-up windows written in the page.
   <dialog class="win" id="x"> opens from any button with data-win="x".
   A window with a title bar can be dragged by it and closed with the × or by clicking outside. */

(function () {
  /* ---------- drag helper (pointer events, ignores tiny moves so clicks still work) ---------- */
  function makeDraggable(target, handle, { onEnd, onMove } = {}) {
    let sx, sy, ox, oy, dragging = false, moved = false;
    handle.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest("[data-nodrag]")) return;
      dragging = true; moved = false;
      sx = e.clientX; sy = e.clientY;
      ox = Number(target.dataset.x || 0); oy = Number(target.dataset.y || 0);
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", e => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      target.classList.add("dragging");
      target.dataset.x = ox + dx; target.dataset.y = oy + dy;
      target.style.translate = `${ox + dx}px ${oy + dy}px`;
      onMove && onMove(dx, dy);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      target.classList.remove("dragging");
      onEnd && onEnd(moved);
    };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    handle.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }, true);
  }


  document.querySelectorAll("dialog.win").forEach(win => {
    win.querySelector(".win-close").addEventListener("click", () => win.close());
    win.addEventListener("click", e => { if (e.target === win) win.close(); });
    const bar = win.querySelector(".win-bar");
    if (bar) makeDraggable(win, bar);
  });

  document.addEventListener("click", e => {
    const opener = e.target.closest("[data-win]");
    const win = opener && document.getElementById(opener.dataset.win);
    if (win) {
      e.preventDefault();
      win.dataset.x = 0; win.dataset.y = 0; win.style.translate = "";
      win.showModal();
    }
  });
})();
