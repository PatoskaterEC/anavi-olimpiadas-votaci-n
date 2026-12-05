import { viewFor, type Actor, type DemoAction, type DemoState } from "./event";
import { migrateDemoState } from "./migration";
import { applyDemoAction } from "./mutations";
import { initialDemo } from "./sample";

export const BROWSER_DEMO_KEY = "anavi-olimpiadas-demo-v3";

function readBrowserState() {
  try {
    const current = window.localStorage.getItem(BROWSER_DEMO_KEY);
    const json = current
      ?? window.localStorage.getItem("anavi-olimpiadas-demo-v2")
      ?? window.localStorage.getItem("anavi-olimpiadas-demo-v1");
    const state: DemoState = json === null ? initialDemo() : JSON.parse(json);
    return { state, firstLoad: current === null };
  } catch {
    throw new Error("No se pudieron leer las fichas guardadas en este navegador.");
  }
}

function writeBrowserState(state: DemoState) {
  try {
    window.localStorage.setItem(BROWSER_DEMO_KEY, JSON.stringify(state));
  } catch {
    throw new Error("No se pudo guardar. Comprueba que el navegador permita almacenar datos para este sitio.");
  }
}

export async function accessBrowserDemo(actor: Actor, action?: DemoAction) {
  const update = () => {
    const { state, firstLoad } = readBrowserState();
    const migrated = migrateDemoState(state);
    const changed = action && applyDemoAction(state, actor, action);
    if (changed) state.revision++;
    if (firstLoad || migrated || changed) writeBrowserState(state);
    return viewFor(state, actor);
  };

  // Evita que dos pestañas sobrescriban las fichas guardadas al mismo tiempo.
  return navigator.locks ? navigator.locks.request(BROWSER_DEMO_KEY, update) : update();
}
