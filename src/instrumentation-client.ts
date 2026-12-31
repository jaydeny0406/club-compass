/** Next calls this when someone asks for another page. The loading bar listens for it. */
export function onRouterTransitionStart(url: string) {
  window.dispatchEvent(new CustomEvent("page-loading", { detail: url }));
}
