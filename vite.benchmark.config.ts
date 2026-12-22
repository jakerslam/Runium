import { mergeConfig } from "vite";
import runium from "./vite.config";
export default mergeConfig(runium, { server: { hmr: false } });
