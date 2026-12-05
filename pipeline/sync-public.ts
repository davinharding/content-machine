/** Prepare public/ for Remotion Studio: brand assets + sample placeholder. */
import { syncBrandToPublic } from "./lib/public";
import { ensurePlaceholder } from "./sample";

syncBrandToPublic();
await ensurePlaceholder();
