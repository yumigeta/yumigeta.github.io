const method = new URLSearchParams(location.search).get("view") === "method";
if (method) await import("./method.mjs");
else await import("./curves.mjs");
