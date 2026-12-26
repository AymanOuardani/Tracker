// Black, white or automatic, set before anything is drawn. Settings calls this again with a new choice.
function theme(choice) {
  var K = 'habity-theme', d = document, t = choice || window.__theme;
  try { if (choice) localStorage.setItem(K, choice); else t = t || localStorage.getItem(K) || localStorage.getItem('tracker-theme'); } catch (e) { t = t || theme.now; }
  if (choice) window.__theme = choice;
  theme.now = t = /^(auto|light|dark)$/.test(t) ? t : 'auto';
  var light = t === 'light' || (t === 'auto' && !matchMedia('(prefers-color-scheme: dark)').matches);
  var set = function (n, v) { var m = d.querySelector('meta[name=' + n + ']'); if (m) m.content = v; };
  d.documentElement.dataset.theme = light ? 'light' : 'dark';
  set('theme-color', light ? '#ffffff' : '#000000'); set('color-scheme', light ? 'light' : 'dark'); set('apple-mobile-web-app-status-bar-style', light ? 'default' : 'black');
  return t;
}
theme();
// The text size chosen in the iPhone's settings
function textSize(n) { if (n) document.documentElement.style.webkitTextSizeAdjust = document.documentElement.style.textSizeAdjust = n + '%'; }
textSize(window.__text);
