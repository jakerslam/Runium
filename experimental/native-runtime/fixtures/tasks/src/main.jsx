import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

async function request(path, options = {}) {
  const response = await fetch("/api/tasks" + path, { ...options, headers: { "content-type": "application/json" } });
  if (!response.ok) throw new Error("Request failed (" + response.status + ")");
  return response.status === 204 ? null : response.json();
}
function App() {
  const [tasks, setTasks] = useState([]), [title, setTitle] = useState(""), [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null), [error, setError] = useState("");
  const load = () => request("").then(setTasks).catch(e => setError(e.message));
  useEffect(() => { void load(); }, []);
  async function change(action) {
    setError("");
    try { await action(); await load(); } catch (e) { setError(e.message); }
  }
  function save(event) {
    event.preventDefault();
    void change(async () => {
      const task = tasks.find(t => t.id === editing);
      await request(editing ? "/" + editing : "", { method: editing ? "PUT" : "POST",
        body: JSON.stringify({ title, done: !!task?.done }) });
      setTitle(""); setEditing(null);
    });
  }
  return <main><h1>Task workspace</h1><p>Plan and track your work.</p>
    <form onSubmit={save}><label>Task title<input required maxLength={120} value={title} onChange={e => setTitle(e.target.value)}/></label>
      <button>{editing ? "Save task" : "Add task"}</button></form>
    {error && <p role="alert">{error}</p>}
    <label>Filter<select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All</option><option value="open">Open</option><option value="done">Completed</option></select></label>
    <ul>{tasks.filter(t => filter === "all" || (filter === "done") === !!t.done).map(t => <li key={t.id}>
      <label><input type="checkbox" checked={!!t.done} onChange={() => void change(() => request("/" + t.id, { method: "PUT", body: JSON.stringify({ title: t.title, done: !t.done }) }))}/>{t.title}</label>
      <button onClick={() => { setEditing(t.id); setTitle(t.title); }}>Edit</button>
      <button onClick={() => void change(() => request("/" + t.id, { method: "DELETE" }))}>Delete</button>
    </li>)}</ul>
  </main>;
}
createRoot(document.getElementById("root")).render(<App/>);
