// Club Penguin Wargrounds: connects the website to the bot API.
// Paste your Render link between the quotes, for example "https://your-bot.onrender.com"
const API_LINK = "https://cpa-bot-t9fx.onrender.com";

// Removes any spaces or slash at the end so page addresses join correctly.
const API_BASE = API_LINK.trim().replace(/\/+$/, "");

// News page: fetch live news now and then every minute.
if (API_BASE && document.getElementById("articles")) {
  const loadNews = async () => {
    try {
      const response = await fetch(API_BASE + "/api/news", { cache: "no-store" });
      if (!response.ok) throw new Error("API returned HTTP " + response.status);
      const data = await response.json();
      window.dispatchEvent(new CustomEvent("cpw:news", { detail: data }));
    } catch (error) {
      console.error("News API error:", error);
    }
  };
  loadNews();
  setInterval(loadNews, 60000);
}
