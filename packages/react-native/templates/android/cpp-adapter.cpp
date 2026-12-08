#include <jni.h>
#include <ReactCommon/CallInvokerHolder.h>
#include <fbjni/fbjni.h>
#include <jsi/jsi.h>

#include "concordium-native.h"

namespace jni = facebook::jni;
namespace jsi = facebook::jsi;
namespace react = facebook::react;

extern "C" JNIEXPORT jboolean JNICALL
Java_com_concordium_sdk_reactnative_ConcordiumNativeModule_nativeInstallRustCrate(
    JNIEnv*, jobject, jlong runtimePointer, jobject callInvokerHolder) {
    if (runtimePointer == 0 || callInvokerHolder == nullptr) {
        return JNI_FALSE;
    }

    try {
        // fbjni supports both the field-based holder and the newer HybridClassBase layout.
        auto holder = jni::static_ref_cast<react::CallInvokerHolder::javaobject>(jni::wrap_alias(callInvokerHolder));
        auto runtime = reinterpret_cast<jsi::Runtime*>(runtimePointer);
        return concordiumnative::installRustCrate(*runtime, holder->cthis()->getCallInvoker());
    } catch (...) {
        jni::translatePendingCppExceptionToJavaException();
        return JNI_FALSE;
    }
}

extern "C" JNIEXPORT jboolean JNICALL
Java_com_concordium_sdk_reactnative_ConcordiumNativeModule_nativeCleanupRustCrate(
    JNIEnv*, jobject, jlong runtimePointer) {
    if (runtimePointer == 0) {
        return JNI_FALSE;
    }

    try {
        auto runtime = reinterpret_cast<jsi::Runtime*>(runtimePointer);
        return concordiumnative::cleanupRustCrate(*runtime);
    } catch (...) {
        jni::translatePendingCppExceptionToJavaException();
        return JNI_FALSE;
    }
}
