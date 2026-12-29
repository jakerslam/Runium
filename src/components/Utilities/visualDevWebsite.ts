export const visualDevWebsite = {
  label: "Studio Atlas website",
  description: "A responsive architecture studio website for exploring Visual Dev.",
  html: "",
  css: "",
  js: "",
  files: [
    { id: "html", name: "index.html", lang: "html" as const, content: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Studio Atlas</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="#top"><span class="brand-mark">A</span> Studio Atlas</a>
    <nav aria-label="Main navigation">
      <a href="#work">Selected work</a>
      <a href="#studio">The studio</a>
      <a class="contact" href="mailto:hello@example.com">Contact</a>
    </nav>
  </header>
  <main id="top">
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">Architecture and interiors</p>
        <h1>Spaces shaped by place.</h1>
        <p class="intro">An independent design studio creating thoughtful spaces for everyday life.</p>
        <a class="primary" href="#work">Explore selected work</a>
      </div>
      <div class="hero-art" role="img" aria-label="Abstract architectural composition">
        <div class="art-sun"></div>
        <div class="art-wall"></div>
        <div class="art-arch"></div>
        <span class="art-caption">Study 01 / Form and light</span>
      </div>
    </section>
    <section class="work" id="work">
      <div class="section-heading">
        <div><p class="eyebrow">Portfolio</p><h2>Selected work</h2></div>
        <div class="filters" aria-label="Filter projects">
          <button type="button" data-filter="all" aria-pressed="true">All</button>
          <button type="button" data-filter="residential" aria-pressed="false">Residential</button>
          <button type="button" data-filter="public" aria-pressed="false">Public</button>
        </div>
      </div>
      <div class="project-grid">
        <article class="project-card" data-category="residential">
          <div class="project-art art-one"></div>
          <p class="eyebrow">Residential · 2025</p>
          <h3>Courtyard House</h3>
          <p>A quiet home organized around an open garden.</p>
        </article>
        <article class="project-card" data-category="public">
          <div class="project-art art-two"></div>
          <p class="eyebrow">Public · 2024</p>
          <h3>North Library</h3>
          <p>A neighborhood library with a generous reading hall.</p>
        </article>
        <article class="project-card" data-category="residential">
          <div class="project-art art-three"></div>
          <p class="eyebrow">Residential · 2024</p>
          <h3>Harbor Apartment</h3>
          <p>A compact renovation in warm natural materials.</p>
        </article>
      </div>
    </section>
    <section class="studio" id="studio">
      <p class="eyebrow">The studio</p>
      <h2>Design with intention.</h2>
      <p>Our practice brings materials, daylight and local context together in each project.</p>
    </section>
  </main>
  <footer class="site-footer">Studio Atlas · Independent design practice</footer>
  <script src="script.js"></script>
</body>
</html>
` },
    { id: "css", name: "style.css", lang: "css" as const, content: `* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; font-family: system-ui, sans-serif; color: #292b25; background: #f6f4ee; }
a { color: inherit; text-decoration: none; }
button { font: inherit; cursor: pointer; }
.site-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 6%; border-bottom: 1px solid #d9d6cb; background: #faf8f2; }
.brand { display: flex; gap: 12px; align-items: center; font-size: 20px; font-weight: 700; }
.brand-mark { background: #334435; color: #fff; padding: 5px 12px; border-radius: 8px; }
nav, .filters { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
.contact, .primary { background: #334435; color: #fff; border-radius: 8px; padding: 12px 18px; }
.hero { display: grid; grid-template-columns: 1fr 1fr; gap: 5%; align-items: center; padding: 7% 6%; }
.hero-copy { padding: 16px 0; }
.eyebrow { color: #58644f; font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
h1, h2, h3, p { margin-top: 0; }
h1 { font-family: Georgia, serif; font-size: clamp(48px, 6vw, 94px); font-weight: 400; line-height: 1.02; letter-spacing: -.05em; margin-bottom: 24px; }
.intro { font-size: 20px; line-height: 1.55; color: #55594d; max-width: 36ch; margin-bottom: 28px; }
.primary { display: inline-block; font-weight: 600; }
.hero-art { height: clamp(320px, 38vw, 540px); position: relative; overflow: hidden; border-radius: 14px; background: linear-gradient(145deg,#d4d8bb,#a9ad8d 55%,#818567); }
.art-sun { position: absolute; width: 30%; aspect-ratio: 1; border-radius: 50%; background: #f5dcb0; top: 10%; right: 12%; }
.art-wall { position: absolute; width: 73%; height: 66%; bottom: 0; left: 0; background: linear-gradient(110deg,#b39c76,#d5bd95); clip-path: polygon(0 12%,100% 0,100% 100%,0 100%); }
.art-arch { position: absolute; width: 38%; height: 47%; bottom: 0; left: 21%; border-radius: 50% 50% 0 0; background: linear-gradient(105deg,#4e5141,#737257); box-shadow: inset 12px 0 24px #3b3c32; }
.art-caption { position: absolute; bottom: 12px; right: 14px; color: #25291f; font-size: 12px; }
.work, .studio { padding: 5% 6%; }
.work { background: #eae8df; }
.section-heading { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; }
h2 { font-family: Georgia, serif; font-size: clamp(32px, 4vw, 58px); font-weight: 400; margin-bottom: 0; }
.filters button { border: 1px solid #a8ad9d; background: transparent; padding: 8px 13px; border-radius: 20px; }
.filters button[aria-pressed="true"] { background: #334435; color: white; border-color: #334435; }
.project-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 18px; }
.project-card { background: #faf8f2; border: 1px solid #d5d2c7; border-radius: 12px; padding: 12px; }
.project-card[hidden] { display: none; }
.project-art { height: 150px; border-radius: 8px; margin-bottom: 16px; }
.art-one { background: linear-gradient(155deg,#d8be93 0 45%,#a1815e 45% 62%,#6d7056 62%); }
.art-two { background: repeating-linear-gradient(90deg,#849478 0 12%,#a8b39c 12% 24%); }
.art-three { background: linear-gradient(125deg,#b9a48c 0 38%,#e5d4b9 38% 70%,#827661 70%); }
.project-card h3 { font-size: 22px; margin-bottom: 6px; }
.project-card p:last-child, .studio p { color: #55594d; line-height: 1.5; }
.studio { max-width: 850px; }
.site-footer { padding: 24px 6%; border-top: 1px solid #d9d6cb; }
@media (max-width: 700px) {
  .site-header, .hero { display: flex; flex-direction: column; align-items: stretch; }
  .site-header { gap: 16px; }
  .project-grid { grid-template-columns: 1fr; }
  .hero-art { height: 320px; }
}
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
` },
    { id: "js", name: "script.js", lang: "js" as const, content: `const filters = document.querySelectorAll("[data-filter]");
const cards = document.querySelectorAll("[data-category]");
filters.forEach(button => button.addEventListener("click", () => {
  const category = button.dataset.filter;
  filters.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  cards.forEach(card => { card.hidden = category !== "all" && card.dataset.category !== category; });
}));
` },
  ],
};
