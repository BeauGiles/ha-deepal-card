  function fireEvent(node, type, detail = {}, bubbles = true, composed = true) {
    node.dispatchEvent(new CustomEvent(type, { detail, bubbles, composed }));
  }

  function navigatePath(node, path) {
    if (!path) return false;
    let next = String(path).trim();
    if (!next) return false;
    if (/^https?:\/\//i.test(next)) {
      try {
        const url = new URL(next);
        next = `${url.pathname}${url.search}${url.hash}`;
      } catch (_err) {
        return false;
      }
    }
    if (!next.startsWith("/")) next = `/${next}`;
    window.history.pushState(null, "", next);
    fireEvent(window, "location-changed", { replace: false });
    fireEvent(node, "location-changed", { replace: false });
    return true;
  }

  function setText(el, value) {
    if (!el) return;
    const root = el.getRootNode && el.getRootNode();
    const labels = root && root.host && root.host._config && root.host._config.labels;
    const next = translate(labels, value == null ? "" : String(value));
    if (el.textContent !== next) el.textContent = next;
  }

  function setIcon(el, icon) {
    if (!el) return;
    if (el.getAttribute("icon") !== icon) el.setAttribute("icon", icon);
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    btn.classList.toggle("busy", !!busy);
  }

  function setDisabled(btn, disabled) {
    if (!btn) return;
    if (btn.disabled !== !!disabled) btn.disabled = !!disabled;
  }

