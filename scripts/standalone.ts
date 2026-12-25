import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const index = resolve("dist/index.html");
const readAsset = (src: string) =>
  readFileSync(resolve("dist", src.replace(/^\.\//, "")), "utf8");
const html = readFileSync(index, "utf8")
  .replace(
    /<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g,
    (_, s: string) =>
      '<script type="module">' +
      readAsset(s).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
    (_, s: string) => "<style>" + readAsset(s) + "</style>",
  );
if (/(?:src|href)="[^"]*assets\//.test(html) || !html.includes("<style>"))
  throw new Error("不完整的自包含预览");
writeFileSync(resolve("dist/ATLAS-002.html"), html);
