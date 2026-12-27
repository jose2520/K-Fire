import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[a-z0-9]+$/i.test(specifier)) {
      const candidate = `${specifier}.ts`;
      const url = new URL(candidate, context.parentURL);
      if (existsSync(fileURLToPath(url))) {
        return nextResolve(candidate, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
