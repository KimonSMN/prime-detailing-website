// Run once per testing environment with the existing server-only Supabase credentials.
import { serverSupabase } from "../server/testingWorkspaceAuth";
import { catalogKey, metadata, readStudio } from "../server/studioBooking";
import { initialStudio } from "../server/studioSeed";

const db = serverSupabase();
const { error } = await metadata(db).upsert(
  { kind: "catalog", entity_id: catalogKey, payload: initialStudio },
  { onConflict: "kind,entity_id", ignoreDuplicates: true },
);
if (error) throw new Error(error.message);
const { catalog } = await readStudio(db);
console.log("Testing catalogue verified", catalog.categories.length, "categories,", catalog.items.length, "items");
