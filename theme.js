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

// Maintenance mode covers every page while the bot has "!maintenance on".
// If the API cannot be reached, only the pages that need it are covered.
// Staff get through both.
(function () {
  const base = "https://cpa-bot-t9fx.onrender.com/api";
  const needsApi = ["armies", "chat", "map", "news", "rankings"];
  const root = document.documentElement;
  const page = location.pathname.split("/").pop().replace(/\.html$/, "") || "index";
  let invite = "https://discord.gg/DdUT2FDCQh";
  let note = "";
  let down = false;
  let fails = 0;

  const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => {
    try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch (e) {}
  };

  // Staff sign-in comes back as #staff=token. Keep it and clean the address.
  const fresh = new URLSearchParams(location.hash.slice(1)).get("staff");
  if (fresh) {
    write("cpw-chat", fresh);
    history.replaceState(null, "", location.pathname + location.search);
  }
  const token = () => read("cpw-chat") || fresh;

  // Staff the bot has checked are remembered until their sign-in runs out,
  // so they can still get through when the API is down.
  let verified = read("cpw-staff");
  const stillValid = value => {
    try {
      const part = value.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(part)).exp > Date.now();
    } catch (e) { return false; }
  };
  const isStaff = () => Boolean(token()) && verified === token() && stillValid(verified);
  const remember = value => { verified = value; write("cpw-staff", value); };

  const get = async path => {
    const stop = new AbortController();
    // A sleeping bot can take about a minute to wake up.
    const timer = setTimeout(() => stop.abort(), 60000);
    try {
      const headers = path === "/auth/me" ? { Authorization: "Bearer " + token() } : {};
      return await fetch(base + path, { headers, cache: "no-store", signal: stop.signal });
    } finally { clearTimeout(timer); }
  };

  const checkStaff = async () => {
    note = "";
    if (!token()) return remember(null);
    try {
      const reply = await get("/auth/me");
      if (reply.status === 401) {
        note = "Your sign-in ran out. Please sign in again.";
        return remember(null);
      }
      if (!reply.ok) return;
      const me = await reply.json();
      if (!me.staff) note = "Signed in as " + me.name + ", but that account is not staff.";
      remember(me.staff === true ? token() : null);
    } catch (e) {
      console.error("Staff check failed:", e);
    }
  };

  const style = document.createElement("style");
  style.textContent =
    "html[data-maintenance] body > :not(#maintenance){display:none !important}" +
    // The banner and menu stay, so visitors can still open the other pages.
    "html[data-apidown] body > :not(#maintenance):not(.extra):not(#sidebar):not(#menuButton){display:none !important}" +
    "#maintenance{max-width:520px;margin:15vh auto;padding:28px 22px;text-align:center;background:#fff;color:#111;border:3px solid #111;box-shadow:8px 8px 0 var(--ha,#ffd21f);width:calc(100% - 40px)}" +
    "#maintenance #staffSignIn{position:fixed;left:12px;top:64px;margin:0;padding:8px 14px;background:#111;color:var(--ha,#ffd21f);border:2px solid var(--ha,#ffd21f);font-size:14px;cursor:pointer}" +
    "#maintenance[data-mode=maintenance] #staffSignIn{left:auto;right:12px;top:12px}" +
    "#maintenance a{display:inline-block;margin-top:8px;padding:10px 18px;background:var(--ha,#ffd21f);color:#111;font-weight:bold;border:2px solid #111}";
  document.head.appendChild(style);

  const screens = {
    maintenance: "<h1>Sorry, this page cannot be found</h1><p>Maintenance mode is currently on.</p><p>If you have any concerns, please join the Discord and dispute them there.</p>",
    apidown: "<h1>Sorry, the API cannot be reached right now</h1><p>Please check again later.</p>"
  };

  const badge = text => {
    let tag = document.getElementById("staffView");
    if (!text) { if (tag) tag.remove(); return; }
    if (!tag) {
      tag = document.createElement("div");
      tag.id = "staffView";
      tag.style.cssText = "position:fixed;left:10px;bottom:14px;z-index:2002;padding:8px 12px;background:#111;color:var(--ha,#ffd21f);border:2px solid var(--ha,#ffd21f);font-weight:bold;font-size:14px";
      document.body.appendChild(tag);
    }
    tag.textContent = text;
  };

  const render = () => {
    const maintenance = read("cpw-maintenance") === "on";
    const blocked = down && needsApi.includes(page);
    const staff = isStaff();
    const mode = staff ? "" : maintenance ? "maintenance" : blocked ? "apidown" : "";
    root.toggleAttribute("data-maintenance", mode === "maintenance");
    root.toggleAttribute("data-apidown", mode === "apidown");
    if (!document.body) return;

    badge(!staff ? "" : maintenance ? "🔧 Maintenance is on: staff view" : blocked ? "⚠️ API is unreachable: staff view" : "");
    let box = document.getElementById("maintenance");
    if (box && box.dataset.mode !== mode) { box.remove(); box = null; }
    if (!mode) return;
    if (!box) {
      box = document.createElement("div");
      box.id = "maintenance";
      box.dataset.mode = mode;
      box.setAttribute("role", "alert");
      box.innerHTML = screens[mode] + "<a id='joinLink'>Join the Discord</a><p id='staffNote'></p><a id='staffSignIn' tabindex='0'>🔒 Staff sign in</a>";
      document.body.appendChild(box);
      // Discord sign-in runs through the API, so it cannot work while that is down.
      box.querySelector("#staffSignIn").addEventListener("click", event => {
        if (!down) return;
        event.preventDefault();
        note = "Staff sign-in needs the API, so it will not work until it is back. Staff who already signed in on this browser get through automatically.";
        render();
      });
    }
    box.querySelector("#joinLink").href = invite;
    box.querySelector("#staffSignIn").href = base + "/auth/discord?staff=" + encodeURIComponent(page);
    box.querySelector("#staffNote").textContent = note;
  };

  const check = async () => {
    let wait = 30000;
    try {
      const reply = await get("/health");
      const data = await reply.json();
      if (!reply.ok || data.database !== "connected") throw new Error("API not ready");
      // Coming back from an outage: reload so the page can fetch its content.
      if (down && needsApi.includes(page) && !isStaff()) return location.reload();
      down = false;
      fails = 0;
      if (/^https:\/\/discord\.(gg|com)\//.test(data.invite || "")) invite = data.invite;
      write("cpw-maintenance", data.maintenance === true ? "on" : "off");
      await checkStaff();
    } catch (e) {
      console.error("API check failed:", e);
      fails += 1;
      // Try a few times first, so one hiccup does not hide the page.
      if (fails >= 3) down = true;
      wait = fails < 3 ? 4000 : 15000;
    }
    render();
    setTimeout(check, wait);
  };

  // Use the last known answer straight away so the page does not flash.
  render();
  document.addEventListener("DOMContentLoaded", () => {
    render();
    check();
  });
})();

// Sidebar on the right with the page links. To add a page, add a line to "pages".
(function () {
  const pages = [
    ["index", "Home", "🏠"], ["map", "World Map", "🗺️"], ["armies", "Armies", "⚔️"],
    ["rankings", "Rankings", "🏆"], ["events", "Events", "📅"], ["news", "News", "📰"], ["penguin-times", "Penguin Times", "🗞️"],
    ["hall-of-fame", "Hall of Fame", "🏛️"], ["rules", "Rules", "📜"], ["chat", "Chat", "💬"], ["staff", "Staff", "⭐"],
    ["cpj", "CPJ", "🐧"], ["cpab", "CPAB", "🛡️"]
  ];

  const style = document.createElement("style");
  style.textContent =
    "header nav{display:none !important}" +
    "#sidebar{display:block;margin:0;text-align:left;position:fixed;top:0;right:0;bottom:0;width:200px;overflow-y:auto;z-index:2000;box-sizing:border-box;padding:18px 10px;background:#111;border-left:4px solid var(--ha,#ffd21f)}" +
    "#sidebar a,#sidebar span.soon{display:flex;justify-content:flex-start;box-sizing:border-box;width:100%;gap:10px;align-items:center;padding:10px;margin-bottom:4px;color:var(--ha,#ffd21f);font-weight:bold;text-decoration:none;border:2px solid transparent}" +
    "#sidebar a:hover,#sidebar a:focus-visible{border-color:var(--ha,#ffd21f)}" +
    "#sidebar a[aria-current]{background:var(--ha,#ffd21f);color:#111}" +
    "#sidebar i{font-style:normal;width:24px;text-align:center}" +
    "#menuButton{display:none;position:fixed;right:14px;bottom:14px;z-index:2001;padding:12px 18px;font:inherit;font-weight:bold;background:#111;color:var(--ha,#ffd21f);border:3px solid var(--ha,#ffd21f);cursor:pointer}" +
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
    discord.style.cssText = "justify-content:center;margin-top:12px;background:var(--ha,#ffd21f);color:#111;border:2px solid var(--ha,#ffd21f)";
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

// Holiday themes: each one lasts the whole month, chosen by the visitor's date.
// To preview a month, add ?month=10 to the end of a page address.
(function () {
  // message, main color, page tint, dots, highlight, decorations, banner stripe
  const themes = {
    1: ["Happy New Year!", "#ffd21f", "#fff3b8", "#f2d75c", "#ffe566", ["🎆", "✨"]],
    2: ["Happy Valentine's Day!", "#ff9ec4", "#ffe3ee", "#ffb3d0", "#ffc4da", ["💖", "💌"]],
    3: ["Happy St. Patrick's Day!", "#6fdc8c", "#e0f8e4", "#a9e6b6", "#b5efc2", ["☘️", "🍀"]],
    4: ["Happy Easter!", "#ffd3da", "#fffaf2", "#ffc4ce", "#ffe4e8", ["🥚", "🐰"]],
    5: ["Memorial Day: Remembering Those Who Served", "#9dc0ff", "#e8f0ff", "#bcd3ff", "#c9dbff", ["⭐", "🇺🇸"]],
    6: ["Happy Pride Month!", "#ffb3e6", "#fff0fa", "#ffcdef", "#ffd6f2", ["🏳️‍🌈", "🌈"], "#e40303,#ff8c00,#ffed00,#008026,#004dff,#750787"],
    7: ["Happy 4th of July!", "#a9ccff", "#fff0f0", "#ffb8b8", "#cfe1ff", ["🎆", "🇺🇸"], "#d62828,#ffffff,#1d4ed8"],
    10: ["Happy Halloween!", "#ff9a2e", "#ffe9d1", "#c9a0e8", "#ffc27d", ["🎃", "🦇"], "#6b21a8,#ff9a2e,#6b21a8"],
    11: ["Happy Thanksgiving!", "#f0ad62", "#fbead6", "#e6c094", "#f6c990", ["🍂", "🦃"]],
    12: ["Happy Holidays!", "#a8dcff", "#eaf6ff", "#bfe2fb", "#cdeaff", ["❄️", "⛄"]]
  };
  // Tab icon for each month. Months not listed keep the normal gold and black shield.
  const logos = { 2: "valentine", 3: "stpatrick", 4: "easter", 5: "stars", 6: "pride", 7: "stars", 10: "halloween", 11: "thanksgiving" };
  const today = new Date();
  const asked = Number(new URLSearchParams(location.search).get("month"));
  let month = asked >= 1 && asked <= 12 ? asked : today.getMonth() + 1;
  // New Year starts a few days early.
  if (!asked && month === 12 && today.getDate() >= 27) month = 1;
  const theme = themes[month];
  if (!theme) return; // No holiday this month: the normal look.

  const [message, main, tint, dots, light, icons, stripe] = theme;
  const style = document.createElement("style");
  style.textContent =
    ":root{--ha:" + main + ";--ht:" + tint + ";--hd:" + dots + ";--h2:" + light + "}" +
    (stripe ? ".extra{border-bottom:6px solid transparent;border-image:linear-gradient(90deg," + stripe + ") 1}" : "") +
    ".holiday-fall{position:fixed;top:-40px;z-index:1500;pointer-events:none;font-size:20px;opacity:.75;animation:holiday-fall linear infinite}" +
    "@keyframes holiday-fall{to{transform:translateY(110vh) rotate(360deg)}}" +
    "@media (prefers-reduced-motion:reduce){.holiday-fall{display:none}}";
  document.head.appendChild(style);

  document.addEventListener("DOMContentLoaded", () => {
    const banner = document.querySelector(".extra");
    if (banner) banner.firstChild.textContent = icons[0] + " " + message + " " + icons[0];
    if (logos[month]) {
      document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
        .forEach(link => { link.href = "icon-" + logos[month] + ".png"; });
    }
    for (let i = 0; i < 10; i++) {
      const bit = document.createElement("span");
      bit.className = "holiday-fall";
      bit.setAttribute("aria-hidden", "true");
      bit.textContent = icons[i % icons.length];
      bit.style.left = i * 10 + 3 + "%";
      bit.style.animationDuration = 9 + (i % 4) * 3 + "s";
      bit.style.animationDelay = -i * 1.7 + "s";
      document.body.appendChild(bit);
    }
  });
})();

// Lockdown screen (!end in Discord). It stays until the Cloudflare variable
// UNLOCK_ID matches the lock code and the bot has been unlocked.
(function () {
  const check = async () => {
    try {
      const lock = await (await fetch("https://cpa-bot-t9fx.onrender.com/api/lock", { cache: "no-store" })).json();
      if (!lock.success) return;

      let locked = lock.active;
      if (!locked && lock.lockId) {
        const reply = await fetch("/unlock", { cache: "no-store" });
        const data = await reply.json().catch(() => ({}));
        locked = data.id !== lock.lockId;
      }

      let screen = document.getElementById("lockdown");
      if (!locked) return screen && screen.remove();
      if (screen) return;

      screen = document.createElement("div");
      screen.id = "lockdown";
      screen.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;text-align:center;background:#111;color:#ffd21f";
      const title = document.createElement("h1");
      title.textContent = "🔒 This site has been locked down";
      const code = document.createElement("p");
      code.textContent = "Lock code: " + lock.lockId;
      screen.append(title, code);
      document.body.appendChild(screen);
    } catch (error) {
      console.error("Lock check failed:", error);
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    check();
    setInterval(check, 30000);
  });
})();
