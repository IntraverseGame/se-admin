// Applies the saved theme before first paint. An external file, because the
// Content-Security-Policy forbids inline script (specs/design-system.md).
// Keep in step with the preferences module (src/modules/preferences): same
// storage key, same values. theme-init.test.ts holds the two together.
(() => {
  let choice = "system";
  try {
    const saved = localStorage.getItem("se-admin.theme");
    if (saved === "light" || saved === "dark") choice = saved;
  } catch {
    // Storage blocked: follow the system.
  }
  const dark =
    choice === "dark" ||
    (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
})();
