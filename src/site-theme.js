// GitHub Pages build only (inlined into <head> of _site/index.html by tools/build.mjs).
// Dark by default; a toolbar button switches light/dark and remembers the choice in this browser.
// The claude.ai artifact does not include this: there the page follows claude.ai's theme.
(() => {
  const KEY = "tech-space-planner-theme", root = document.documentElement;
  let theme = "dark";
  try { if (localStorage.getItem(KEY) === "light") theme = "light"; } catch (e) {}
  const apply = () => {
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = theme;
    const b = document.getElementById("themeBtn");
    if (b) { b.textContent = theme === "dark" ? "Light mode" : "Dark mode"; b.setAttribute("aria-pressed", theme === "dark"); }
  };
  apply();
  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.querySelector(".bar");
    if (!bar) return;
    bar.insertAdjacentHTML("beforeend", '<span class="sep"></span><button id="themeBtn" title="Switch between light and dark">Light mode</button>');
    document.getElementById("themeBtn").onclick = () => {
      theme = theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, theme); } catch (e) {}
      apply();
    };
    apply();
  });
})();
