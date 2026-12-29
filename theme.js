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
    document.querySelector(".extra")?.appendChild(button);
  });
})();

// Maintenance mode: covers the page while the bot has "!maintenance on".
(function () {
  const api = "https://cpa-bot-t9fx.onrender.com/api/health";
  const fallbackInvite = "https://discord.gg/DdUT2FDCQh";
  const root = document.documentElement;
  let invite = fallbackInvite;
  const base = api.replace("/health", "");
  const page = location.pathname.split("/").pop().replace(/\.html$/, "") || "index";
  let note = "";

  // Staff sign-in comes back as #staff=token. Keep it and clean the address.
  const fresh = new URLSearchParams(location.hash.slice(1)).get("staff");
  let token = fresh;
  try {
    if (fresh) localStorage.setItem("cpw-chat", fresh);
    token = fresh || localStorage.getItem("cpw-chat");
  } catch (e) {}
  if (fresh) history.replaceState(null, "", location.pathname + location.search);

  // The bot checks the Discord role, so only real staff get through.
  const isStaffMember = async () => {
    note = "";
    if (!token) return false;
    const reply = await fetch(base + "/auth/me", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
    if (reply.status === 401) { note = "Your sign-in ran out. Please sign in again."; return false; }
    const me = await reply.json();
    if (!me.staff) note = "Signed in as " + me.name + ", but that account is not staff.";
    return me.staff === true;
  };

  const badge = on => {
    let tag = document.getElementById("staffView");
    if (!on) { if (tag) tag.remove(); return; }
    if (tag) return;
    tag = document.createElement("div");
    tag.id = "staffView";
    tag.textContent = "🔧 Maintenance is on: staff view";
    tag.style.cssText = "position:fixed;left:10px;bottom:14px;z-index:2002;padding:8px 12px;background:#111;color:#ffd21e;border:2px solid #ffd21e;font-weight:bold;font-size:14px";
    document.body.appendChild(tag);
  };

  const style = document.createElement("style");
  style.textContent =
    "html[data-maintenance] body > :not(#maintenance){display:none !important}" +
    "#maintenance{max-width:520px;margin:15vh auto;padding:28px 22px;text-align:center;background:#fff;color:#111;border:3px solid #111;box-shadow:8px 8px 0 #ffd21e;width:calc(100% - 40px)}" +
    "#maintenance #staffSignIn{position:fixed;top:12px;right:12px;margin:0;padding:8px 14px;background:#111;color:#ffd21e;border:2px solid #ffd21e;font-size:14px}" +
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
      box.innerHTML = "<h1>Sorry, this page cannot be found</h1><p>Maintenance mode is currently on.</p><p>If you have any concerns, please join the Discord and dispute them there.</p><a id='joinLink'>Join the Discord</a><p id='staffNote'></p><a id='staffSignIn'>🔒 Staff sign in</a>";
      document.body.appendChild(box);
    }
    box.querySelector("#joinLink").href = invite;
    box.querySelector("#staffSignIn").href = base + "/auth/discord?staff=" + encodeURIComponent(page);
    box.querySelector("#staffNote").textContent = note;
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
      const staff = last && await isStaffMember();
      show(last && !staff);
      badge(staff);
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

// Sidebar on the right with the page links. To add a page, add a line to "pages".
(function () {
  const pages = [
    ["index", "Home", "🏠"], ["map", "World Map", "🗺️"], ["armies", "Armies", "⚔️"],
    ["rankings", "Rankings", "🏆"], ["events", "Events", "📅"], ["news", "News", "📰"], ["penguin-times", "Penguin Times", "🗞️"],
    ["rules", "Rules", "📜"], ["chat", "Chat", "💬"], ["staff", "Staff", "⭐"],
    ["cpj", "CPJ", "🐧"], ["cpab", "CPAB", "🛡️"]
  ];

  const style = document.createElement("style");
  style.textContent =
    "header nav{display:none !important}" +
    "#sidebar{display:block;margin:0;text-align:left;position:fixed;top:0;right:0;bottom:0;width:200px;overflow-y:auto;z-index:2000;box-sizing:border-box;padding:18px 10px;background:#111;border-left:4px solid #ffd21e}" +
    "#sidebar a,#sidebar span.soon{display:flex;justify-content:flex-start;box-sizing:border-box;width:100%;gap:10px;align-items:center;padding:10px;margin-bottom:4px;color:#ffd21e;font-weight:bold;text-decoration:none;border:2px solid transparent}" +
    "#sidebar a:hover,#sidebar a:focus-visible{border-color:#ffd21e}" +
    "#sidebar a[aria-current]{background:#ffd21e;color:#111}" +
    "#sidebar i{font-style:normal;width:24px;text-align:center}" +
    "#menuButton{display:none;position:fixed;right:14px;bottom:14px;z-index:2001;padding:12px 18px;font:inherit;font-weight:bold;background:#111;color:#ffd21e;border:3px solid #ffd21e;cursor:pointer}" +
    "@media (min-width:900px){body{padding-right:200px !important}html[data-maintenance] body{padding-right:0 !important}}" +
    "@media (max-width:899px){body{padding-bottom:70px !important}#menuButton{display:block}" +
    "#sidebar{width:220px;visibility:hidden;transform:translateX(100%);transition:transform .2s,visibility .2s;padding-bottom:80px}" +
    "#sidebar.open{visibility:visible;transform:none}}";
  document.head.appendChild(style);

  document.addEventListener("DOMContentLoaded", () => {
    const here = location.pathname.split("/").pop().replace(/\.html$/, "") || "index";
    const side = document.createElement("nav");
    side.id = "sidebar";
    side.setAttribute("aria-label", "Pages");
    pages.forEach(([file, name, symbol]) => {
      const item = document.createElement(file ? "a" : "span");
      if (file) item.href = file + ".html"; else { item.className = "soon"; item.title = "Coming soon"; }
      if (file === here) item.setAttribute("aria-current", "page");
      const icon = document.createElement("i");
      icon.textContent = symbol;
      icon.setAttribute("aria-hidden", "true");
      item.append(icon, name);
      side.appendChild(item);
    });

    const discord = document.createElement("a");
    discord.href = "https://discord.gg/DdUT2FDCQh";
    discord.target = "_blank";
    discord.rel = "noopener";
    discord.textContent = "Join the Discord";
    discord.style.cssText = "justify-content:center;margin-top:12px;background:#ffd21e;color:#111;border:2px solid #ffd21e";
    side.appendChild(discord);

    const button = document.createElement("button");
    button.type = "button";
    button.id = "menuButton";
    const set = open => {
      side.classList.toggle("open", open);
      button.textContent = open ? "✕ Close" : "☰ Menu";
      button.setAttribute("aria-expanded", open);
    };
    set(false);
    button.addEventListener("click", () => set(!side.classList.contains("open")));
    document.addEventListener("click", e => { if (!side.contains(e.target) && e.target !== button) set(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") set(false); });
    document.body.append(side, button);
  });
})();
