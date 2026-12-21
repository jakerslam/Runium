import { Bug, BugPlay, Command, Files, GitBranch, History, Package, Search, SquareTerminal } from "lucide-react";

export const CODE_STUDIO_ACTIVITY_ITEMS = [
  { type: "explorer", label: "Files", icon: <Files size={15} /> },
  { type: "search", label: "Search", icon: <Search size={15} /> },
  { type: "dependencies", label: "Packages", icon: <Package size={15} /> },
  { type: "history", label: "History", icon: <History size={15} /> },
  { type: "git", label: "Git", icon: <GitBranch size={15} /> },
  { type: "tests", label: "Tests", icon: <Bug size={15} /> },
  { type: "step-debugger", label: "JS Debugger", icon: <BugPlay size={15} /> },
  { type: "python", label: "Python", icon: <Command size={15} /> },
  { type: "terminal", label: "Terminal", icon: <SquareTerminal size={15} /> },
];
import React from "react";
