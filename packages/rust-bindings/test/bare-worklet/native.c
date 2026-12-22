#include <bare-kit.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

#ifdef __ANDROID__
#include <android/log.h>
#include <jni.h>
#endif

static void fail(const char *message) {
#ifdef __ANDROID__
    __android_log_write(ANDROID_LOG_ERROR, "ConcordiumBareProbe", message);
#endif
    fprintf(stderr, "%s\n", message);
    exit(1);
}

static void request(bare_ipc_t *ipc, const char *path) {
    unsigned char bytes[BARE_IPC_READ_BUFFER_SIZE];
    FILE *file = fopen(path, "rb");
    if (!file) fail("Could not open the request frame");
    size_t size = fread(bytes, 1, sizeof(bytes), file);
    if (!feof(file) || ferror(file) || size < 4) fail("Invalid request frame");
    fclose(file);

    size_t sent = 0;
    for (int attempt = 0; attempt < 5000 && sent < size; attempt++) {
        int count = bare_ipc_write(ipc, bytes + sent, size - sent);
        if (count == bare_ipc_would_block) {
            usleep(10000);
        } else {
            if (count <= 0) fail("Could not send the request frame");
            sent += (size_t) count;
        }
    }
    if (sent != size) fail("Timed out sending the request frame");
}

static void read_exactly(bare_ipc_t *ipc, unsigned char *bytes, size_t size) {
    size_t read = 0;
    for (int attempt = 0; attempt < 5000 && read < size; attempt++) {
        int count = bare_ipc_read(ipc, bytes + read, size - read);
        if (count == bare_ipc_would_block) {
            usleep(10000);
        } else {
            if (count <= 0) fail("Worklet IPC closed before returning a response");
            read += (size_t) count;
        }
    }
    if (read != size) fail("Timed out reading the worklet response");
}

static void response(bare_ipc_t *ipc) {
    unsigned char header[4];
    read_exactly(ipc, header, sizeof(header));
    uint32_t size = ((uint32_t) header[0] << 24) | ((uint32_t) header[1] << 16) |
                    ((uint32_t) header[2] << 8) | (uint32_t) header[3];
    unsigned char body[BARE_IPC_READ_BUFFER_SIZE + 1];
    if (size >= sizeof(body)) fail("Worklet response exceeds the fixture limit");
    read_exactly(ipc, body, size);
#ifdef __ANDROID__
    body[size] = 0;
    __android_log_write(ANDROID_LOG_INFO, "ConcordiumBareProbe", (const char *) body);
#else
    fwrite(body, 1, size, stdout);
    putchar('\n');
    fflush(stdout);
#endif
}

static int run_probe(const char *bundle_path, const char *initialize_frame, const char *run_frame,
                     const bare_worklet_options_t *options) {
    FILE *bundle = fopen(bundle_path, "rb");
    if (!bundle || fseek(bundle, 0, SEEK_END) != 0) fail("Could not open the worklet bundle");
    long size = ftell(bundle);
    if (size <= 0 || fseek(bundle, 0, SEEK_SET) != 0) fail("Could not determine the worklet bundle size");
    unsigned char *source = malloc((size_t) size);
    if (!source || fread(source, 1, (size_t) size, bundle) != (size_t) size) fail("Could not read the worklet bundle");
    fclose(bundle);

    bare_worklet_t *worklet;
    bare_ipc_t *ipc;
    if (bare_worklet_create(options, &worklet) != 0) fail("Could not create the Bare Kit worklet");
    if (bare_ipc_create(worklet, &ipc) != 0) fail("Could not create Bare Kit IPC");
    if (bare_worklet_start(worklet, bundle_path, source, (size_t) size, 0, NULL) != 0) fail("Could not start the worklet");
    free(source);
    request(ipc, initialize_frame);
    response(ipc);
    request(ipc, run_frame);
    response(ipc);
    bare_ipc_destroy(ipc);
    bare_worklet_destroy(worklet);
    return bare_worklet_teardown() == 0 ? 0 : 1;
}

#ifdef __ANDROID__
JNIEXPORT jint JNICALL Java_org_concordium_bareprobe_ProbeActivity_runProbe(
    JNIEnv *env, jobject activity, jstring bundle, jstring initialize, jstring run) {
    bare_worklet_options_t options = {0};
    JavaVM *jvm;
    if ((*env)->GetJavaVM(env, &jvm) != JNI_OK) fail("Could not get the Android JVM");
    options.platform.android.jvm = jvm;
    options.platform.android.context = activity;
    const char *bundle_path = (*env)->GetStringUTFChars(env, bundle, NULL);
    const char *initialize_frame = (*env)->GetStringUTFChars(env, initialize, NULL);
    const char *run_frame = (*env)->GetStringUTFChars(env, run, NULL);
    if (!bundle_path || !initialize_frame || !run_frame) fail("Could not read Android fixture paths");
    int status = run_probe(bundle_path, initialize_frame, run_frame, &options);
    (*env)->ReleaseStringUTFChars(env, bundle, bundle_path);
    (*env)->ReleaseStringUTFChars(env, initialize, initialize_frame);
    (*env)->ReleaseStringUTFChars(env, run, run_frame);
    return status;
}
#else
int main(int argc, char **argv) {
    if (argc != 4) fail("Usage: native /absolute/path/probe.bundle initialize.frame run.frame");
    return run_probe(argv[1], argv[2], argv[3], NULL);
}
#endif
