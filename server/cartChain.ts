/**
 * Tiny personal helper: /tools/cart-chain#q=<base64url JSON array of URLs>
 *
 * Opens several theBlez add-to-cart links one after another from a single
 * tap on a phone alert. theBlez adds the spot and redirects back to the page
 * that sent the visitor (the Referer), so this page runs again and opens the
 * next link; when the list is done it opens the theBlez cart.
 *
 * Only https://theblez.com/add_to_cart links are accepted. Nothing is bought:
 * the visitor checks out on theBlez themselves.
 */
import type { Express } from "express";

const PAGE = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="unsafe-url">
<meta name="robots" content="noindex,nofollow">
<title>Adding spots to your cart…</title>
<style>body{font:18px/1.4 -apple-system,system-ui,sans-serif;background:#111;color:#eee;display:flex;min-height:90vh;align-items:center;justify-content:center;text-align:center;padding:20px}a{color:#7cf}</style>
</head><body><div id="m">Adding spots to your cart…</div>
<script>
(function () {
  var KEY = "cartChainQueue", CART = "https://theblez.com/cart/";
  var ok = /^https:\\/\\/theblez\\.com\\/add_to_cart\\?/;
  var m = document.getElementById("m");
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  var h = location.hash.match(/q=([A-Za-z0-9_-]+)/);
  if (h) {
    try {
      var b64 = h[1].replace(/-/g, "+").replace(/_/g, "/");
      var urls = JSON.parse(decodeURIComponent(escape(atob(b64)))).filter(function (u) { return ok.test(u); }).slice(0, 10);
      save({ q: urls, total: urls.length, at: Date.now() });
    } catch (e) { m.textContent = "That link looks broken."; return; }
    history.replaceState(null, "", location.pathname);
  }

  var s = load();
  if (!s || Date.now() - s.at > 10 * 60 * 1000) {   // nothing pending (or stale)
    m.innerHTML = 'Nothing to add. <a href="' + CART + '">Open your theBlez cart</a>';
    return;
  }
  if (s.q.length === 0) {
    localStorage.removeItem(KEY);
    m.textContent = "Done — opening your cart…";
    location.replace(CART);
    return;
  }
  var next = s.q.shift();
  s.at = Date.now();
  save(s);
  m.textContent = "Adding spot " + (s.total - s.q.length) + " of " + s.total + "…";
  location.href = next;
})();
</script></body></html>`;

export function registerCartChain(app: Express) {
  app.get("/tools/cart-chain", (_req, res) => {
    res.set("X-Robots-Tag", "noindex, nofollow");
    res.set("Cache-Control", "no-store");
    res.type("html").send(PAGE);
  });
}
