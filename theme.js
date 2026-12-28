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

// Maintenance mode: covers the page while the bot has "!maintenance on".
(function () {
  const api = "https://cpa-bot-t9fx.onrender.com/api/health";
  const fallbackInvite = "https://discord.gg/DdUT2FDCQh";
  const root = document.documentElement;
  let invite = fallbackInvite;

  const style = document.createElement("style");
  style.textContent =
    "html[data-maintenance] body > :not(#maintenance){display:none !important}" +
    "#maintenance{max-width:520px;margin:15vh auto;padding:28px 22px;text-align:center;background:#fff;color:#111;border:3px solid #111;box-shadow:8px 8px 0 #ffd21e;width:calc(100% - 40px)}" +
    "#maintenance a{display:inline-block;margin-top:8px;padding:10px 18px;background:#ffd21e;color:#111;font-weight:bold;border:2px solid #111}";
  document.head.appendChild(style);

  const show = on => {
    root.toggleAttribute("data-maintenance", on);
    if (!document.body) return;
    let box = document.getElementById("maintenance");
    if (!on) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement("div");
      box.id = "maintenance";
      box.setAttribute("role", "alert");
      box.innerHTML = "<h1>Sorry, this page cannot be found</h1><p>Maintenance mode is currently on.</p><p>If you have any concerns, please join the Discord and dispute them there.</p><a>Join the Discord</a>";
      document.body.appendChild(box);
    }
    box.querySelector("a").href = invite;
  };

  // Remember the last answer so the page does not flash while the bot wakes up.
  let last = false;
  try { last = localStorage.getItem("cpw-maintenance") === "on"; } catch (e) {}
  if (last) root.setAttribute("data-maintenance", "");

  const check = async () => {
    try {
      const data = await (await fetch(api, { cache: "no-store" })).json();
      // While the bot is still starting it does not know the setting yet.
      if (data.database !== "connected") { setTimeout(check, 3000); return; }
      last = data.maintenance === true;
      if (/^https:\/\/discord\.(gg|com)\//.test(data.invite || "")) invite = data.invite;
      try { localStorage.setItem("cpw-maintenance", last ? "on" : "off"); } catch (e) {}
      show(last);
    } catch (e) {
      console.error("Maintenance check failed:", e);
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    show(last);
    check();
    setInterval(check, 30000);
  });
})();

// "Join the Discord" button under the menu on every page.
document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector("header");
  if (!header) return;
  const link = document.createElement("a");
  link.id = "joinDiscord";
  link.href = "https://discord.gg/DdUT2FDCQh";
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Join the Discord";
  link.style.cssText = "display:table;margin:12px auto;padding:10px 22px;background:#ffd21e;color:#111;font-weight:bold;border:2px solid #111;box-shadow:0 0 0 2px #ffd21e;text-decoration:none";
  header.appendChild(link);
});
