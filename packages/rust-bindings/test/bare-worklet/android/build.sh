#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
if [[ $# != 2 ]]; then
    echo "Usage: android/build.sh /absolute/path/to/bare-kit.h /absolute/path/to/libbare-kit.so" >&2
    exit 1
fi

header="$1"
kit_library="$2"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK path}"
ndk="${ANDROID_NDK_HOME:-$sdk/ndk/27.1.12297006}"
build_tools="$sdk/build-tools/36.0.0"
android_jar="$sdk/platforms/android-35/android.jar"
case "$(uname -s)" in
    Darwin) ndk_host=darwin-x86_64 ;;
    Linux) ndk_host=linux-x86_64 ;;
    *) echo "Unsupported Android build host" >&2; exit 1 ;;
esac
toolchain="$ndk/toolchains/llvm/prebuilt/$ndk_host"
build="$(mktemp -d)"
trap 'rm -rf "$build"' EXIT
mkdir -p "$build"/{assets,classes,dex,lib/arm64-v8a}

cp "${BARE_PROBE_BUNDLE:-probe.bundle}" "$build/assets/probe.bundle"
cp initialize.frame run.frame "$build/assets/"
cp android-addons/arm64-v8a/*.so "$kit_library" \
    "$toolchain/sysroot/usr/lib/aarch64-linux-android/libc++_shared.so" "$build/lib/arm64-v8a/"
"$toolchain/bin/aarch64-linux-android29-clang" -shared -fPIC -Wall -Wextra -Werror \
    -I "$(dirname "$header")" -L "$(dirname "$kit_library")" -lbare-kit -llog \
    native.c -o "$build/lib/arm64-v8a/libprobe-host.so"
javac --release 8 -classpath "$android_jar" -d "$build/classes" android/ProbeActivity.java
"$build_tools/d8" --min-api 29 --lib "$android_jar" --output "$build/dex" \
    "$build/classes/org/concordium/bareprobe/ProbeActivity.class"
"$build_tools/aapt2" link -I "$android_jar" --manifest android/AndroidManifest.xml \
    -A "$build/assets" -o "$build/unsigned.apk"
cp "$build/dex/classes.dex" "$build/classes.dex"
(cd "$build" && zip -q -0 -r unsigned.apk classes.dex lib)
"$build_tools/zipalign" -P 16 -f 4 "$build/unsigned.apk" "$build/aligned.apk"
if [[ ! -f .wdk/probe.jks ]]; then
    keytool -genkeypair -keystore .wdk/probe.jks -storepass android -keypass android \
        -alias probe -dname 'CN=Concordium Bare Probe' -keyalg RSA -validity 365
fi
"$build_tools/apksigner" sign --ks .wdk/probe.jks --ks-pass pass:android --key-pass pass:android \
    --out probe.apk "$build/aligned.apk"
