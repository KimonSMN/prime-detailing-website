import { build } from "esbuild";

for (const name of ["book", "booking-availability"]) {
  await build({
    entryPoints: ["server/entries/" + name + ".ts"],
    outfile: "api/" + name + ".js",
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    target: "node22",
  });
}
