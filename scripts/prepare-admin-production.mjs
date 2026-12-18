import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const stage = await mkdtemp(join(tmpdir(), "prime-admin-production-"));
const archive = join(stage, "baseline.tar");
execFileSync("git", ["archive", "--format=tar", "--output", archive, "origin/main"], { cwd: root });
execFileSync("tar", ["-xf", archive, "-C", stage]);
await rm(archive);
await mkdir(join(stage, "server"), { recursive: true });
await cp(join(root, "src/components/testing-admin"), join(stage, "src/components/testing-admin"), { recursive: true });
for (const name of ["testingAdminData", "testingBackend", "testingEmployeeData", "testingBookingAddons", "bookingSchedule", "clientContact"]) {
  await copyFile(join(root, "src/lib", name + ".ts"), join(stage, "src/lib", name + ".ts"));
}
for (const name of ["testingWorkspace", "testingWorkspaceAuth", "testingNotifications", "testingSchedule", "testingPublicBooking"]) {
  await copyFile(join(root, "server", name + ".ts"), join(stage, "server", name + ".ts"));
}
await copyFile(join(root, "src/pages/TestingAdminPage.tsx"), join(stage, "src/pages/TestingAdminPage.tsx"));
await copyFile(join(root, "src/integrations/supabase/client.ts"), join(stage, "src/integrations/supabase/client.ts"));

const appPath = join(stage, "src/App.tsx");
let app = await readFile(appPath, "utf8");
if (!app.includes("const AdminBookings =") || !app.includes("<TopNavbar />") || app.includes('path="/testing-admin"')) {
  throw new Error("Production App.tsx changed. Review the route integration before continuing.");
}
app = app.replace("BrowserRouter, Routes, Route }", "BrowserRouter, Routes, Route, useLocation }")
  .replace("const AdminBookings =", 'const TestingAdminPage = React.lazy(() => import("./pages/TestingAdminPage"));\nconst AdminBookings =')
  .replace("const App = () => {", 'function LegacyNavigation() {\n  const { pathname } = useLocation();\n  return pathname.replace(/\\/+$/, "") === "/testing-admin" ? null : <TopNavbar />;\n}\n\nconst App = () => {')
  .replace("          <TopNavbar />", "          <LegacyNavigation />")
  .replace('<Route path="/admin" element={<AdminBookings />} />', '<Route path="/admin" element={<AdminBookings />} />\n              <Route path="/testing-admin" element={<TestingAdminPage />} />');
await writeFile(appPath, app);
const pagePath = join(stage, "src/pages/TestingAdminPage.tsx");
let page = await readFile(pagePath, "utf8");
page = page.replace("return testingBackendEnabled ? <ConnectedWorkspace /> : <DemoWorkspace />;", "return <ConnectedWorkspace />;")
  .replace("testingAuth, testingBackendEnabled, workspaceRequest", "testingAuth, workspaceRequest");
await writeFile(pagePath, page);
for (const name of ["testing-workspace", "testing-admin-availability"]) {
  const source = (await readFile(join(root, "api", name + ".ts"), "utf8"))
    .replace('  if (process.env.TESTING_WORKSPACE_ENABLED !== "true") return res.status(503).json({ error: "Testing backend is not configured." });\n', "");
  const input = join(stage, "api", name + ".ts");
  await writeFile(input, source);
  execFileSync(join(root, "node_modules/.bin/esbuild"), [input, "--bundle", "--platform=node", "--format=esm", "--packages=external", "--target=node22", "--outfile=" + join(stage, "api", name + ".js")]);
  await rm(input);
}
await writeFile(join(stage, ".vercelignore"), "node_modules\ndist\n.env\n.env.*\n.git\n");
console.log("Prepared isolated admin deployment:", stage);
console.log("Review the directory, link it to the intended Vercel project, and deploy explicitly.");
