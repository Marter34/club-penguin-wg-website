// Dark mode: applies the saved choice right away, then adds the switch button.
(function () {
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem("cpw-theme"); } catch (e) {}
  // With no saved choice, follow the device setting.
  const dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.toggleAttribute("data-dark", dark);

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "themeToggle";
    // Moon switches to dark mode, sun switches back to light.
    const icon = body => '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + body + "</svg>";
    const moon = icon('<path fill="currentColor" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>');
    const sun = icon('<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
    const label = () => {
      const dark = root.hasAttribute("data-dark");
      const name = dark ? "Switch to light mode" : "Switch to dark mode";
      button.innerHTML = dark ? sun : moon;
      button.setAttribute("aria-label", name);
      button.title = name;
    };
    button.addEventListener("click", () => {
      const next = root.toggleAttribute("data-dark");
      try { localStorage.setItem("cpw-theme", next ? "dark" : "light"); } catch (e) {}
      label();
    });
    label();
    // Goes in the top banner so it never covers the page.
    document.querySelector(".extra").appendChild(button);
  });
})();
