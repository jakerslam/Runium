export type PythonBenchmarkValue = string | number | number[];

export interface PythonCurriculumBenchmark {
  id: string;
  topic: string;
  prompt: string;
  reference: string;
  alternate: string;
  incorrect: string;
  expected: PythonBenchmarkValue;
}

const cases: PythonCurriculumBenchmark[] = [];
function add(topic: string, index: number, prompt: string, reference: string, alternate: string, incorrect: string, expected: PythonBenchmarkValue): void {
  cases.push({ id: topic + "-" + String(index).padStart(3, "0"), topic, prompt, reference, alternate, incorrect, expected });
}

// Ten original, bounded variants per skill family keep the assessment repeatable.
for (let n = 1; n <= 10; n++) {
  const expected = n * n + 2 * n;
  add("numeric-operators", n, "Compute the square of " + n + " plus twice the same value.",
    "n = " + n + "\nanswer = n * n + 2 * n",
    "answer = sum([" + n + " * " + n + ", " + n + ", " + n + "])",
    "answer = " + n + " * " + n + " - 2 * " + n, expected);
}

const words = ["runium", "python", "arrays", "banana", "data", "graph", "loops", "scope", "debug", "learn"];
words.forEach((word, index) => {
  const expected = [...word].filter(char => "aeiou".includes(char.toLowerCase())).length;
  const text = JSON.stringify(word);
  add("strings", index + 1, "Count the vowels in " + JSON.stringify(word) + ".",
    "text = " + text + "\nanswer = sum(1 for char in text.lower() if char in 'aeiou')",
    "text = " + text + "\nanswer = 0\nfor char in text.lower():\n    if char in 'aeiou':\n        answer += 1",
    "text = " + text + "\nanswer = len(text)", expected);
});

const scores = [0, 49, 50, 51, 60, 79, 80, 99, 100, 101];
scores.forEach((score, index) => {
  const expected = score >= 50 ? "pass" : "retry";
  add("conditionals", index + 1, "Return pass for score " + score + " when it meets the 50 point threshold.",
    "score = " + score + "\nanswer = 'pass' if score >= 50 else 'retry'",
    "score = " + score + "\nif score >= 50:\n    answer = 'pass'\nelse:\n    answer = 'retry'",
    "score = " + score + "\nanswer = 'retry' if score >= 50 else 'pass'", expected);
});

for (let n = 1; n <= 10; n++) {
  const expected = n * (n + 1) / 2;
  add("loops", n, "Sum every integer from 1 through " + n + ".",
    "n = " + n + "\nanswer = 0\nfor value in range(1, n + 1):\n    answer += value",
    "n = " + n + "\nanswer = sum(range(1, n + 1))",
    "n = " + n + "\nanswer = sum(range(1, n))", expected);
}

const clampInputs = [-5, -2, -1, 11, 12, 15, 20, -10, 30, 100];
clampInputs.forEach((value, index) => {
  const expected = Math.max(0, Math.min(10, value));
  add("functions", index + 1, "Write a clamp function that limits " + value + " to the inclusive range 0 through 10.",
    "x = " + value + "\ndef clamp(value):\n    return min(max(value, 0), 10)\nanswer = clamp(x)",
    "x = " + value + "\nanswer = 0 if x < 0 else 10 if x > 10 else x",
    "x = " + value + "\nanswer = x", expected);
});

const listCases = [[2, 1, 3], [4, 2, 5, 1], [8, 3, 6, 2], [0, 5, 2], [9, 4, 7, 1], [3, 8, 1, 6], [7, 2, 9, 4], [5, 0, 3, 8], [6, 1, 4, 9], [2, 7, 3, 5]];
listCases.forEach((values, index) => add("lists", index + 1, "Reverse the order of " + JSON.stringify(values) + ".",
  "values = " + JSON.stringify(values) + "\nanswer = []\nfor value in values:\n    answer.insert(0, value)",
  "values = " + JSON.stringify(values) + "\nanswer = values[::-1]",
  "values = " + JSON.stringify(values) + "\nanswer = sorted(values)", [...values].reverse()));

const tupleCases = [[1, 2, 3], [4, 1, 7], [8, 3, 5], [2, 9, 6], [5, 0, 4], [7, 2, 8], [3, 6, 1], [9, 4, 2], [6, 8, 0], [2, 5, 9]];
tupleCases.forEach((values, index) => add("tuples", index + 1, "Unpack " + JSON.stringify(values) + " and return the values in reverse order as a list.",
  "a, b, c = " + JSON.stringify(values) + "\nanswer = [c, b, a]",
  "values = " + JSON.stringify(values) + "\nanswer = list(reversed(tuple(values)))",
  "answer = " + JSON.stringify(values), [...values].reverse()));

for (let n = 1; n <= 10; n++) {
  const left = [n, n + 1, n + 2];
  const right = [n + 1, n + 2, n + 3];
  add("sets", n, "Count the values shared by " + JSON.stringify(left) + " and " + JSON.stringify(right) + ".",
    "a = set(" + JSON.stringify(left) + ")\nb = set(" + JSON.stringify(right) + ")\nanswer = len(a & b)",
    "a = set(" + JSON.stringify(left) + ")\nb = set(" + JSON.stringify(right) + ")\nanswer = sum(1 for value in a if value in b)",
    "a = set(" + JSON.stringify(left) + ")\nb = set(" + JSON.stringify(right) + ")\nanswer = len(a | b)", 2);
}

for (let n = 1; n <= 10; n++) {
  const values = { a: n, b: n + 1, c: n + 2 };
  const expected = 3 * n + 3;
  add("dictionaries", n, "Sum the values in " + JSON.stringify(values) + ".",
    "values = " + JSON.stringify(values) + "\nanswer = sum(values.values())",
    "values = " + JSON.stringify(values) + "\nanswer = 0\nfor value in values.values():\n    answer += value",
    "values = " + JSON.stringify(values) + "\nanswer = len(values)", expected);
}

for (let n = 1; n <= 10; n++) {
  const values = [n, n + 1, n + 2, n + 3, n + 4];
  const expected = values.filter(value => value % 2 === 0).map(value => value * value);
  add("comprehensions", n, "Return the squares of the even values in " + JSON.stringify(values) + ".",
    "values = " + JSON.stringify(values) + "\nanswer = [value * value for value in values if value % 2 == 0]",
    "values = " + JSON.stringify(values) + "\nanswer = list(map(lambda value: value * value, filter(lambda value: value % 2 == 0, values)))",
    "values = " + JSON.stringify(values) + "\nanswer = [value * value for value in values]", expected);
}

for (let n = 1; n <= 10; n++) {
  const values = [n + 8, n + 1, n + 6, n + 3, n + 10, n + 4];
  const rank = n % 4 + 1;
  const ordered = [...values].sort((a, b) => a - b);
  const expected = ordered[ordered.length - rank]!;
  add("search-and-sorting", n, "Find the " + rank + "th largest value in " + JSON.stringify(values) + ".",
    "values = " + JSON.stringify(values) + "\nrank = " + rank + "\nanswer = sorted(values)[-rank]",
    "values = " + JSON.stringify(values) + "\nrank = " + rank + "\nanswer = sorted(values, reverse=True)[rank - 1]",
    "values = " + JSON.stringify(values) + "\nrank = " + rank + "\nanswer = sorted(values)[rank - 1]", expected);
}

const fibonacciInputs = [4, 6, 7, 9, 10, 11, 12, 14, 15, 16];
const fibonacci = (n: number): number => n < 2 ? n : fibonacci(n - 1) + fibonacci(n - 2);
fibonacciInputs.forEach((n, index) => add("recursion-and-dynamic-programming", index + 1, "Compute Fibonacci number " + n + ".",
  "def fib(value):\n    if value < 2:\n        return value\n    return fib(value - 1) + fib(value - 2)\nanswer = fib(" + n + ")",
  "a, b = 0, 1\nfor _ in range(" + n + "):\n    a, b = b, a + b\nanswer = a",
  "answer = " + n, fibonacci(n)));

const rectangles: Array<[number, number]> = [[1, 2], [2, 3], [3, 5], [5, 7], [6, 9], [8, 10], [2, 8], [3, 9], [4, 6], [7, 11]];
rectangles.forEach(([width, height], index) => add("classes-and-objects", index + 1, "Create a rectangle class and calculate the area of " + width + " by " + height + ".",
  "class Rectangle:\n    def __init__(self, width, height):\n        self.width = width\n        self.height = height\n    def area(self):\n        return self.width * self.height\nanswer = Rectangle(" + width + ", " + height + ").area()",
  "width, height = " + width + ", " + height + "\nanswer = width * height",
  "width, height = " + width + ", " + height + "\nanswer = 2 * (width + height)", width * height));

for (let n = 2; n <= 11; n++) {
  const expected = n * (n + 1) * (2 * n + 1) / 6;
  add("iterators-and-generators", n - 1, "Sum the squares from 1 through " + n + " with a generator.",
    "def squares(limit):\n    for value in range(1, limit + 1):\n        yield value * value\nanswer = sum(squares(" + n + "))",
    "answer = sum(value * value for value in range(1, " + (n + 1) + "))",
    "answer = sum(range(1, " + (n + 1) + "))", expected);
}

const parseInputs = ["5", "-3", "bad", "17", "oops", "0", "42", "x9", "-8", ""];
parseInputs.forEach((value, index) => {
  const expected = /^-?\d+$/.test(value) ? Number(value) : 0;
  add("exceptions-and-validation", index + 1, "Parse " + JSON.stringify(value) + " as an integer, returning zero when it is invalid.",
    "value = " + JSON.stringify(value) + "\ntry:\n    answer = int(value)\nexcept ValueError:\n    answer = 0",
    "value = " + JSON.stringify(value) + "\nanswer = int(value) if value.lstrip('-').isdigit() else 0",
    "value = " + JSON.stringify(value) + "\nanswer = len(value) + 1", expected);
});

export const PYTHON_CURRICULUM_BENCHMARKS: readonly PythonCurriculumBenchmark[] = cases;

export function buildPythonCurriculumBenchmarkProgram(): string {
  const encodedCases = JSON.stringify(PYTHON_CURRICULUM_BENCHMARKS);
  return [
    "import json",
    "cases = json.loads(" + JSON.stringify(encodedCases) + ")",
    "failures = []",
    "for case in cases:",
    "    for variant in ('reference', 'alternate'):",
    "        scope = {}",
    "        exec(compile(case[variant], '<curriculum-benchmark>', 'exec'), scope, scope)",
    "        if scope.get('answer') != case['expected']:",
    "            failures.append(case['id'] + ' rejected a correct ' + variant + ' solution')",
    "    scope = {}",
    "    exec(compile(case['incorrect'], '<curriculum-benchmark>', 'exec'), scope, scope)",
    "    if scope.get('answer') == case['expected']:",
    "        failures.append(case['id'] + ' accepted an incorrect solution')",
    "if failures:",
    "    raise AssertionError('\\n'.join(failures[:20]))",
    "print('python-curriculum-benchmarks:', len(cases), 'cases,', len(cases) * 3, 'solutions checked')",
  ].join('\n');
}

if (PYTHON_CURRICULUM_BENCHMARKS.length !== 150) throw new Error("The Python curriculum corpus must contain exactly 150 cases.");
