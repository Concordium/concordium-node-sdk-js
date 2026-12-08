import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { moduleDir, npm, prepareGenerator } from './prepare-generator.mjs';

const native = fileURLToPath(new URL('../', import.meta.url));
const pkg = join(native, '../rust-bindings');
const templatesDir = join(native, 'templates');
const assets = join(pkg, 'lib/react-native');
const binding = join(pkg, 'react-native.js');
const podspec = 'ConcordiumNative.podspec';

const requested = process.argv[2] ?? process.env.CONCORDIUM_NATIVE_TARGETS ?? '';
const targets = new Set(requested.split(',').filter(Boolean));
for (const target of targets) {
    if (target !== 'ios' && target !== 'android') {
        throw new Error(`Unknown native target "${target}". Use ios, android, or ios,android.`);
    }
}
if (targets.has('ios') && process.platform !== 'darwin') {
    throw new Error('The iOS SDK artifacts require macOS and Xcode.');
}

function run(command, args) {
    execFileSync(command, args, {
        cwd: moduleDir,
        stdio: 'inherit',
        env: { ...process.env, RUSTUP_TOOLCHAIN: process.env.CONCORDIUM_NATIVE_RUST_TOOLCHAIN ?? '1.89' },
    });
}

function copy(source, destination) {
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(source, destination, { recursive: true });
}

function replaceRequired(source, pattern, value) {
    if (!pattern.test(source)) {
        throw new Error(`The UniFFI Android template changed: ${pattern}`);
    }
    return source.replace(pattern, value);
}

rmSync(assets, { force: true, recursive: true });
rmSync(join(pkg, 'android'), { force: true, recursive: true });
rmSync(join(pkg, podspec), { force: true });
copy(join(templatesDir, 'NativeConcordiumNative.ts'), join(assets, 'spec/NativeConcordiumNative.ts'));
writeFileSync(
    binding,
    `export function getBindings() {
    throw new Error('This rust-bindings build has no React Native artifacts. Use a mobile release or set CONCORDIUM_NATIVE_TARGETS when building locally.');
}
`
);

if (targets.size) {
    const runtime = prepareGenerator(() => run(npm, ['ci', '--legacy-peer-deps']));
    const generator = join(runtime, 'crates/ubrn_cli/Cargo.toml');
    for (const target of targets) {
        run('cargo', [
            'run',
            '--quiet',
            '--locked',
            '--manifest-path',
            generator,
            '--',
            'build',
            target,
            '--release',
            '--and-generate',
        ]);
    }

    copy(join(runtime, 'cpp/includes'), join(assets, 'runtime/include'));
    copy(join(runtime, 'LICENSE'), join(assets, 'runtime/LICENSE'));
    copy(join(moduleDir, 'cpp'), join(assets, 'cpp'));
    copy(join(moduleDir, 'src/NativeConcordiumNative.ts'), join(assets, 'spec/NativeConcordiumNative.ts'));
    run(join(moduleDir, 'node_modules/.bin/esbuild'), [
        'src/index.ts',
        '--bundle',
        '--format=esm',
        '--platform=neutral',
        '--target=es2020',
        '--external:react-native',
        `--alias:uniffi-bindgen-react-native=${join(runtime, 'typescript/src/index.ts')}`,
        `--outfile=${binding}`,
    ]);

    if (targets.has('ios')) {
        copy(join(templatesDir, podspec), join(pkg, podspec));
        copy(join(moduleDir, 'ios/ConcordiumNative.h'), join(assets, 'ios/ConcordiumNative.h'));
        copy(join(moduleDir, 'ios/ConcordiumNative.mm'), join(assets, 'ios/ConcordiumNative.mm'));
        const framework = 'ConcordiumReactNativeFramework.xcframework';
        copy(join(moduleDir, framework), join(assets, framework));
    }

    if (targets.has('android')) {
        const android = join(moduleDir, 'android');
        for (const path of ['src/main', 'proguard-rules.pro']) {
            copy(join(android, path), join(pkg, 'android', path));
        }
        copy(join(templatesDir, 'android/cpp-adapter.cpp'), join(pkg, 'android/cpp-adapter.cpp'));
        const gradle = readFileSync(join(android, 'build.gradle'), 'utf8');
        let stagedGradle = replaceRequired(
            gradle,
            /jsRootDir = file\("\.\.\/src\/"\)/,
            'jsRootDir = file("../lib/react-native/spec")'
        );
        stagedGradle = replaceRequired(
            stagedGradle,
            /def isNewArchitectureEnabled\(\) \{[^}]*\}/,
            `def isNewArchitectureEnabled() {
  if (rootProject.findProperty("newArchEnabled") == "false") {
    throw new GradleException("ConcordiumNative requires the New Architecture. Enable newArchEnabled in android/gradle.properties and rebuild.")
  }
  return true
}`
        );
        writeFileSync(join(pkg, 'android/build.gradle'), stagedGradle);
        const cmake = readFileSync(join(android, 'CMakeLists.txt'), 'utf8');
        let relocated = replaceRequired(
            cmake,
            /# Resolve the path to the uniffi-bindgen-react-native package[\s\S]*?get_filename_component\([^\n]*\)\n/,
            ''
        );
        relocated = replaceRequired(relocated, /\.\.\/cpp/g, '../lib/react-native/cpp');
        relocated = replaceRequired(
            relocated,
            /\$\{UNIFFI_BINDGEN_PATH\}\/cpp\/includes/,
            '../lib/react-native/runtime/include'
        );
        relocated = replaceRequired(
            relocated,
            /cmake_minimum_required\(VERSION 3\.9\.0\)/,
            'cmake_minimum_required(VERSION 3.22)'
        );
        writeFileSync(
            join(pkg, 'android/CMakeLists.txt'),
            relocated + '\ntarget_link_options(concordium-native PRIVATE "-Wl,-z,max-page-size=16384")\n'
        );
    }
}
