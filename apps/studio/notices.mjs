import { appendFileSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

// Ship the notices with the static site, including the compiler in the worker.
const packages = [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "postcss",
  "nanoid",
  "picocolors",
  "source-map-js",
  "typescript",
  "jsonc-parser",
  "zod",
];
const notices = packages.map((name) => {
  const dir = new URL("../../node_modules/" + name + "/", import.meta.url);
  const files = readdirSync(dir).filter((file) =>
    /^(license(\.md|\.txt)?|ThirdPartyNoticeText\.txt)$/i.test(file),
  );
  if (!files.length) throw Error("Missing license for " + name);
  return [
    name,
    ...files.map((file) => readFileSync(new URL(file, dir), "utf8")),
  ].join("\n");
});
writeFileSync("dist/THIRD-PARTY-NOTICES.txt", notices.join("\n\n"));
appendFileSync(
  "dist/THIRD-PARTY-NOTICES.txt",
  "\n\n" + readFileSync("simple-license.txt", "utf8"),
);
