import type { VercelRequest, VercelResponse } from "@vercel/node";
import { workspaceIdentity } from "../testingWorkspaceAuth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (!identity) return res.status(401).json({ error: "Please sign in as an admin." });
    if (identity.role !== "admin") return res.status(403).json({ error: "Admin access is required." });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(503).json({ error: "Admin access could not be verified." });
  }
}
