// Live tournament brackets on the map page. The bot updates them with "!tournament win".
(function () {
  const list = document.getElementById("tournamentList");
  if (!list || typeof API_BASE === "undefined") return;

  const style = document.createElement("style");
  style.textContent =
    ".bracket-scroll{overflow-x:auto;padding-bottom:8px}" +
    ".bracket{display:flex;gap:18px;min-width:min-content}" +
    ".round{display:flex;flex-direction:column;justify-content:space-around;gap:12px;flex:0 0 180px}" +
    ".round h4{margin:0;text-align:center}" +
    ".match{background:#fff;color:#111;border:2px solid #111;box-shadow:4px 4px 0 var(--ha,#ffd21f)}" +
    ".side{padding:8px 10px;overflow-wrap:anywhere}" +
    ".side + .side{border-top:2px solid #111}" +
    ".side.won{background:var(--ha,#ffd21f);font-weight:bold}" +
    ".side.lost{text-decoration:line-through;opacity:.55}" +
    ".side.waiting{font-style:italic;opacity:.6}" +
    ".champion{display:inline-block;padding:8px 14px;margin:0 0 12px;background:var(--ha,#ffd21f);color:#111;border:2px solid #111;font-weight:bold}";
  document.head.appendChild(style);

  const add = (parent, tag, className, text) => {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text) item.textContent = text;
    parent.appendChild(item);
    return item;
  };

  const roundName = (index, total) =>
    index === total - 1 ? "Final" : index === total - 2 ? "Semifinals" :
    index === total - 3 ? "Quarterfinals" : "Round " + (index + 1);

  const side = (box, match, name) => {
    let state = "";
    if (!name) state = "waiting";
    else if (match.winner) state = match.winner === name ? "won" : "lost";
    const label = name || (match.bye ? "No opponent" : "To be decided");
    add(box, "div", "side " + state, label + (state === "won" ? " ✓" : ""));
  };

  const draw = tournaments => {
    list.textContent = "";
    if (!tournaments.length) {
      add(list, "div", "empty", "No tournament is running right now.");
      return;
    }
    tournaments.forEach(tournament => {
      add(list, "h3", "", "🏆 " + tournament.name + (tournament.status === "open" ? "" : " (finished)"));
      if (tournament.winner) {
        add(list, "p", "champion", "Champion: " + tournament.winner + " · Runner-up: " + tournament.runnerUp);
      }
      const bracket = add(add(list, "div", "bracket-scroll"), "div", "bracket");
      tournament.rounds.forEach((round, index) => {
        const column = add(bracket, "div", "round");
        add(column, "h4", "", roundName(index, tournament.rounds.length));
        round.forEach(match => {
          const box = add(column, "div", "match");
          side(box, match, match.a);
          side(box, match, match.b);
        });
      });
    });
  };

  const status = document.getElementById("tournamentStatus");
  let shown = "";
  const load = async () => {
    try {
      const reply = await fetch(API_BASE + "/api/tournaments", { cache: "no-store" });
      const data = await reply.json();
      if (!reply.ok || !data.success) throw new Error("API returned " + reply.status);
      // Redraw only on changes, so sideways scrolling is not reset.
      const next = JSON.stringify(data.tournaments);
      if (next !== shown) { shown = next; draw(data.tournaments); }
      status.textContent = "Live. Last checked " + new Date().toLocaleTimeString() + ".";
    } catch (error) {
      console.error("Tournament error:", error);
      if (!shown) list.textContent = "";
      status.textContent = "The bracket could not be refreshed. Trying again shortly.";
    }
    setTimeout(load, 15000);
  };
  load();
})();
