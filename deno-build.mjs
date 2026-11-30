// source from: https://github.com/colinhacks/zod/blob/main/deno-build.mjs
// Although this script generates code for use in Deno, this script itself is// written for Node so that contributors do not need to install Deno to build.
// @ts-check

import {
    mkdirSync,
    readdirSync,
    readFileSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";

const projectRoot = process.cwd();
const nodeSrcRoot = join(projectRoot, "src");
const denoLibRoot = join(projectRoot, "dist");

const resolveImport = (/** @type {string} */ nodePath, /** @type {string} */ target) => {
    if (!/^\.\.?(?:\/|$)/.test(target)) {
        return target;
    }

    const candidates = target.endsWith(".ts")
        ? [target]
        : [target + ".ts", target.replace(/\/$/, "") + "/index.ts"];

    for (const candidate of candidates) {
        if (statSync(join(dirname(nodePath), candidate), { throwIfNoEntry: false })?.isFile()) {
            return candidate;
        }
    }
    throw new Error(`Cannot resolve ${target} from ${nodePath}`);
};

const walkAndBuild = (/** @type string */ dir) => {
    for (const entry of readdirSync(join(nodeSrcRoot, dir), {
        withFileTypes: true,
        encoding: "utf-8",
    })) {
        if (entry.isDirectory()) {
            walkAndBuild(join(dir, entry.name));
        } else if (entry.isFile() && entry.name.endsWith(".ts")) {
            const nodePath = join(nodeSrcRoot, dir, entry.name);
            const denoPath = join(denoLibRoot, dir, entry.name);

            // skip those files
            if (/\.spec\.ts$/.test(nodePath)) {
                // console.log(`Skipping ${nodePath}`);
                continue;
            }

            const nodeSource = readFileSync(nodePath, { encoding: "utf-8" });

            let denoSource = nodeSource;
            const { importedFiles } = ts.preProcessFile(nodeSource);
            for (const { fileName, pos, end } of importedFiles.reverse()) {
                const target = resolveImport(nodePath, fileName);
                if (target !== fileName) {
                    denoSource = denoSource.slice(0, pos + 1) + target + denoSource.slice(end + 1);
                }
            }

            mkdirSync(dirname(denoPath), { recursive: true });
            writeFileSync(denoPath, denoSource, { encoding: "utf-8" });
        }
    }
};

walkAndBuild("");
