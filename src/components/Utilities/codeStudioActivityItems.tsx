import { Bug, FlaskConical, FileCode2, Files, GitBranch, History, Package, Search, SquareTerminal } from "lucide-react";

export const CODE_STUDIO_ACTIVITY_ITEMS = [
  { type: "explorer", label: "Files", tooltip: "Files — browse and organize project files", icon: <Files size={18} strokeWidth={1.75} /> },
  { type: "search", label: "Search", tooltip: "Search — find and replace across project files", icon: <Search size={18} strokeWidth={1.75} /> },
  { type: "dependencies", label: "Packages", tooltip: "Packages — inspect project dependencies", icon: <Package size={18} strokeWidth={1.75} /> },
  { type: "history", label: "History", tooltip: "History — review and restore project snapshots", icon: <History size={18} strokeWidth={1.75} /> },
  { type: "git", label: "Git", tooltip: "Git — stage and commit local project files", icon: <GitBranch size={18} strokeWidth={1.75} /> },
  { type: "step-debugger", label: "JS Debugger", tooltip: "JS Debugger — step through JavaScript with breakpoints", icon: <Bug size={18} strokeWidth={1.75} /> },
  { type: "tests", label: "Tests", tooltip: "Tests — run project tests", icon: <FlaskConical size={18} strokeWidth={1.75} /> },
  { type: "python", label: "Python", tooltip: "Python — run code in the isolated Python runtime", icon: <FileCode2 size={18} strokeWidth={1.75} /> },
  { type: "terminal", label: "Terminal", tooltip: "Terminal — run safe file commands", icon: <SquareTerminal size={18} strokeWidth={1.75} /> },
];
import React from "react";
