import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const moduleDir = fileURLToPath(new URL('../module/', import.meta.url));
export const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

export function prepareGenerator(install) {
    const runtime = join(moduleDir, 'node_modules/uniffi-bindgen-react-native');
    const manifest = JSON.parse(readFileSync(join(moduleDir, 'package.json'), 'utf8'));
    const runtimePackage = join(runtime, 'package.json');
    if (
        !existsSync(runtimePackage) ||
        JSON.parse(readFileSync(runtimePackage, 'utf8')).version !==
            manifest.dependencies['uniffi-bindgen-react-native'] ||
        !existsSync(join(moduleDir, 'node_modules/esbuild/package.json'))
    ) {
        install();
    }

    // npm omits Cargo.lock. Use the lockfile from the commit that published 0.29.3-1
    // (c758c2327b9dc1eb15b11e6a565da2519c2378ad) for both WASM and mobile generation.
    copyFileSync(new URL('uniffi-bindgen-react-native.Cargo.lock', import.meta.url), join(runtime, 'Cargo.lock'));
    return runtime;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const runtime = prepareGenerator(() =>
        execFileSync(npm, ['ci', '--legacy-peer-deps'], { cwd: moduleDir, stdio: ['inherit', 2, 2] })
    );
    process.stdout.write(runtime);
}
