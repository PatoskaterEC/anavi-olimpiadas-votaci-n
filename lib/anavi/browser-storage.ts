import { viewFor, type Actor, type DemoAction, type DemoState } from "./event";
import { applyDemoAction } from "./mutations";
import { initialDemo } from "./sample";

export const BROWSER_DEMO_KEY = "anavi-olimpiadas-demo-v1";

function readBrowserState(): DemoState | null {
  try {
    const json = window.localStorage.getItem(BROWSER_DEMO_KEY);
    return json === null ? null : JSON.parse(json);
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
    const previous = readBrowserState();
    const state = previous ?? initialDemo();
    const changed = action && applyDemoAction(state, actor, action);
    if (changed) state.revision++;
    if (!previous || changed) writeBrowserState(state);
    return viewFor(state, actor);
  };

  // Evita que dos pestañas sobrescriban las fichas guardadas al mismo tiempo.
  return navigator.locks ? navigator.locks.request(BROWSER_DEMO_KEY, update) : update();
}
