// Original synthetic completion tasks. Each family varies its domain and identifiers.
const families = [
  i => ["javascript", `function total${i}(items) {\n  return items.reduce((sum, item) => `, ", 0);\n}", `sum + item.${["price","cost","amount","value","weight"][i]}`],
  i => ["javascript", `const records${i} = users.map(user => `, ");", "user.id"],
  i => ["javascript", `button${i}.addEventListener('click', event => {\n  `, "\n});", "event.preventDefault();"],
  i => ["javascript", `function clamp${i}(value, max) {\n  return Math.min(`, ", max);\n}", "value"],
  i => ["typescript", `interface Report${i} {\n  id: string;\n  `, "\n}", "total: number;"],
  i => ["typescript", `function first${i}<T>(items: T[]): T | undefined {\n  return `, ";\n}", "items[0]"],
  i => ["typescript", `type Result${i} = { ok: boolean };\nconst isReady = (result: Result${i}) => `, ";", "result.ok"],
  i => ["typescript", `export function Badge${i}({ label }: { label: string }) {\n  return <span>{`, "}</span>;\n}", "label"],
  i => ["typescript", `const [count${i}, setCount] = useState(0);\nreturn <button onClick={() => `, "}>Add</button>;", "setCount(c => c + 1)"],
  i => ["html", `<form id="form-${i}">\n  <label for="email">Email</label>\n  <input `, ">\n</form>", 'type="email"'],
  i => ["html", `<section id="section-${i}">\n  <h2>Summary</h2>\n  `, "\n</section>", "<p>"],
  i => ["css", `.grid-${i} {\n  display: grid;\n  grid-template-columns: `, ";\n}", "repeat(2, 1fr)"],
  i => ["css", `.card-${i}:hover {\n  background-color: `, ";\n}", "#fff"],
  i => ["python", `def square_${i}(value):\n    return `, "\n", "value * value"],
  i => ["python", `def names_${i}(users):\n    result = []\n    for user in users:\n        result.append(`, ")\n    return result", "user.name"],
  i => ["python", `from pathlib import `, `\npath_${i} = Path("data.csv")`, "Path"],
];
export const tournamentCases = families.flatMap((family, index) =>
  Array.from({ length: 5 }, (_, i) => {
    const [language, prefix, suffix, expected] = family(i);
    return { id: `ii-${index}-${i}`, language, prefix, suffix, expected };
  }));
