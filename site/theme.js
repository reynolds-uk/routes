// Before anything is drawn, so the page doesn't flash.
let t; try { t = localStorage.getItem("theme"); } catch { /* private window */ }
document.documentElement.dataset.theme = t ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
document.documentElement.classList.add("js");
