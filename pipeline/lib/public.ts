import fs from "node:fs";
import path from "node:path";
import { linkOrCopy } from "./io";
import { PUBLIC_DIR, ROOT } from "./paths";

/** Mirror brand assets (fonts, sfx) into public/ so Remotion can serve them. */
export const syncBrandToPublic = () => {
  for (const sub of ["fonts", "sfx"]) {
    const src = path.join(ROOT, "brand", sub);
    for (const f of fs.readdirSync(src)) {
      if (f.startsWith(".")) continue;
      linkOrCopy(path.join(src, f), path.join(PUBLIC_DIR, "brand", sub, f));
    }
  }
};
