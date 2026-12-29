/** Standalone, dependency-free examples. All displayed data is local sample data. */
const baseStyles = `* { box-sizing: border-box; }
:root { font-family: system-ui, sans-serif; color: #182538; background: #f3f6fa; }
body { margin: 0; }
main { width: min(900px, 100% - 2rem); margin: 3rem auto; }
h1, h2, p { margin: 0; }
button, input, select { font: inherit; }
button, select { cursor: pointer; }
button, input, select { border: 1px solid #c5cfdd; border-radius: .65rem; padding: .65rem .9rem; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 3px solid #4675dd; outline-offset: 2px; }
.primary { background: #244bb2; color: white; border-color: #244bb2; }
.muted { color: #536378; }
.panel { background: white; border: 1px solid #dbe2ec; border-radius: 1rem; padding: 1.25rem; }
`;

export const APPLICATION_STARTERS = {
  taskManager: {
    label: "Task manager",
    description: "Add, complete, filter and remove tasks in a responsive workspace.",
    html: `<main>
  <header>
    <p class="eyebrow">Workspace</p>
    <h1>Task manager</h1>
    <p class="muted">Organize your next steps. Tasks live for this preview session.</p>
  </header>
  <section class="panel" aria-label="Tasks">
    <form id="add-task">
      <label for="task-name">New task</label>
      <div class="row">
        <input id="task-name" required maxlength="120" placeholder="What needs doing?">
        <button class="primary">Add task</button>
      </div>
    </form>
    <div class="filters" aria-label="Filter tasks">
      <button type="button" data-filter="all" aria-pressed="true">All</button>
      <button type="button" data-filter="open" aria-pressed="false">Open</button>
      <button type="button" data-filter="done" aria-pressed="false">Done</button>
    </div>
    <p id="summary" class="muted" role="status"></p>
    <ul id="tasks"></ul>
  </section>
</main>`,
    css: baseStyles + `header { margin-bottom: 1.5rem; }
h1 { font-size: clamp(2rem, 6vw, 3rem); margin: .3rem 0; }
.eyebrow { color: #244bb2; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: .8rem; }
label { font-weight: 600; }
.row, .filters, li { display: flex; align-items: center; gap: .65rem; }
.row { margin-top: .5rem; }
input:not([type="checkbox"]) { flex: 1; min-width: 0; }
.filters { margin: 1.5rem 0 .75rem; flex-wrap: wrap; }
.filters [aria-pressed="true"] { background: #e4ebff; color: #183c9a; }
ul { padding: 0; list-style: none; margin: .75rem 0 0; }
li { padding: .75rem 0; border-top: 1px solid #dbe2ec; }
li label { flex: 1; overflow-wrap: anywhere; font-weight: 400; }
li input { flex: none; }
li:has(input:checked) label { text-decoration: line-through; color: #536378; }
@media (max-width: 480px) { .row { align-items: stretch; flex-direction: column; } main { margin: 1rem auto; } }
`,
    js: `const tasks = [
  { id: 1, name: "Plan the next release", done: false },
  { id: 2, name: "Review the project brief", done: true }
];
let nextId = 3;
let filter = "all";
const list = document.querySelector("#tasks");
const input = document.querySelector("#task-name");

function render() {
  list.replaceChildren();
  const visible = tasks.filter(task => filter === "all" || (filter === "done") === task.done);
  document.querySelector("#summary").textContent =
    tasks.filter(task => !task.done).length + " open · " + tasks.length + " total";
  for (const task of visible) {
    const item = document.createElement("li");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.id = "task-" + task.id;
    check.checked = task.done;
    check.addEventListener("change", () => { task.done = check.checked; render(); });
    const label = document.createElement("label");
    label.htmlFor = check.id;
    label.textContent = task.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + task.name);
    remove.addEventListener("click", () => {
      tasks.splice(tasks.indexOf(task), 1);
      render();
      input.focus();
    });
    item.append(check, label, remove);
    list.append(item);
  }
  if (!visible.length) {
    const item = document.createElement("li");
    item.textContent = "No tasks in this view.";
    list.append(item);
  }
}

document.querySelector("#add-task").addEventListener("submit", event => {
  event.preventDefault();
  const name = input.value.trim();
  if (!name) return;
  tasks.push({ id: nextId++, name, done: false });
  input.value = "";
  if (filter === "done") document.querySelector('[data-filter="all"]').click();
  else render();
  input.focus();
});
document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => {
    filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(b =>
      b.setAttribute("aria-pressed", String(b === button)));
    render();
  });
});
render();
`,
  },
  dashboard: {
    label: "Analytics dashboard",
    description: "Explore sample metrics with a working date range and accessible chart.",
    html: `<main>
  <header>
    <div><p class="muted">Sample workspace</p><h1>Analytics dashboard</h1></div>
    <label>Period
      <select id="period">
        <option value="7">Last 7 days</option>
        <option value="14">Last 14 days</option>
      </select>
    </label>
  </header>
  <section class="metrics" aria-label="Summary">
    <div class="panel"><p class="muted">Visits</p><strong id="visits"></strong></div>
    <div class="panel"><p class="muted">Signups</p><strong id="signups"></strong></div>
    <div class="panel"><p class="muted">Conversion</p><strong id="conversion"></strong></div>
  </section>
  <section class="panel">
    <h2>Daily visits</h2>
    <p class="muted">Illustrative data for the selected period.</p>
    <div id="chart" role="img"></div>
  </section>
</main>`,
    css: baseStyles + `header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.5rem; }
h1 { font-size: clamp(1.7rem, 5vw, 2.6rem); }
.metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: .75rem; margin-bottom: .75rem; }
strong { display: block; font-size: clamp(1.5rem, 4vw, 2.3rem); margin-top: .3rem; }
#chart { display: flex; align-items: end; gap: clamp(2px, 1vw, 10px); height: 220px; margin-top: 1rem; border-bottom: 1px solid #c5cfdd; }
.bar { flex: 1; min-width: 0; background: #426bc6; border-radius: .3rem .3rem 0 0; }
@media (max-width: 480px) { .metrics { grid-template-columns: 1fr; } main { margin: 1rem auto; } }
`,
    js: `const dailyVisits = [84, 120, 96, 150, 110, 138, 165, 102, 126, 143, 117, 174, 160, 188, 132];
const dailySignups = [4, 6, 5, 9, 6, 8, 11, 5, 7, 9, 6, 12, 10, 13, 8];
const period = document.querySelector("#period");

function render() {
  const count = Number(period.value);
  const visits = dailyVisits.slice(-count);
  const total = visits.reduce((sum, value) => sum + value, 0);
  const signups = dailySignups.slice(-count).reduce((sum, value) => sum + value, 0);
  document.querySelector("#visits").textContent = total.toLocaleString();
  document.querySelector("#signups").textContent = signups.toLocaleString();
  document.querySelector("#conversion").textContent = (100 * signups / total).toFixed(1) + "%";
  const chart = document.querySelector("#chart");
  chart.replaceChildren();
  chart.setAttribute("aria-label", "Daily visits, oldest to newest: " + visits.join(", "));
  for (const value of visits) {
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = (100 * value / Math.max(...dailyVisits)) + "%";
    bar.title = value + " visits";
    chart.append(bar);
  }
}
period.addEventListener("change", render);
render();
`,
  },
  portfolio: {
    label: "Project portfolio",
    description: "Showcase projects with responsive cards and working category filters.",
    html: `<main>
  <header>
    <p class="muted">Independent designer</p>
    <h1>Alex Morgan</h1>
    <p class="intro">Digital products and thoughtful interfaces.</p>
  </header>
  <section aria-label="Selected projects">
    <h2>Selected projects</h2>
    <div class="filters" aria-label="Project category">
      <button type="button" data-category="all" aria-pressed="true">All</button>
      <button type="button" data-category="Product" aria-pressed="false">Product</button>
      <button type="button" data-category="Web" aria-pressed="false">Web</button>
    </div>
    <div id="projects"></div>
  </section>
</main>`,
    css: baseStyles + `header { padding-bottom: 2rem; margin-bottom: 2rem; border-bottom: 1px solid #c5cfdd; }
h1 { font-size: clamp(2.5rem, 8vw, 4.5rem); letter-spacing: -.05em; }
.intro { font-size: 1.25rem; margin-top: .5rem; }
.filters { display: flex; gap: .5rem; margin: 1rem 0; }
.filters [aria-pressed="true"] { background: #e4ebff; color: #183c9a; }
#projects { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); gap: 1rem; }
.swatch { height: 5rem; border-radius: .6rem; margin-bottom: .8rem; }
.panel p { margin-top: .5rem; }
details { margin-top: 1rem; }
summary { cursor: pointer; color: #244bb2; }
`,
    js: `const projects = [
  { title: "Atlas workspace", category: "Product", color: "#c7d8fa", description: "A planning tool for distributed teams.", detail: "Research focused on reducing context switching during weekly planning." },
  { title: "Northline journal", category: "Web", color: "#f3d9c5", description: "An editorial home for long-form stories.", detail: "A flexible reading layout designed for desktop and mobile." },
  { title: "Pulse dashboard", category: "Product", color: "#c9e8d8", description: "A clear view of operational metrics.", detail: "Key metrics and trends are grouped around everyday decisions." }
];
const container = document.querySelector("#projects");
function render(category) {
  container.replaceChildren();
  for (const project of projects.filter(p => category === "all" || p.category === category)) {
    const card = document.createElement("article");
    card.className = "panel";
    const swatch = document.createElement("div");
    swatch.className = "swatch";
    swatch.style.background = project.color;
    swatch.setAttribute("aria-hidden", "true");
    const title = document.createElement("h3");
    title.textContent = project.title;
    const description = document.createElement("p");
    description.textContent = project.category + " · " + project.description;
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Project notes";
    const note = document.createElement("p");
    note.textContent = project.detail;
    details.append(summary, note);
    card.append(swatch, title, description, details);
    container.append(card);
  }
}
document.querySelectorAll("[data-category]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-category]").forEach(b =>
      b.setAttribute("aria-pressed", String(b === button)));
    render(button.dataset.category);
  });
});
render("all");
`,
  },
} satisfies Record<string, { label: string; description: string; html: string; css: string; js: string }>;
