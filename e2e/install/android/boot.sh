#!/usr/bin/env bash
set -euo pipefail
mkdir -p "$EVIDENCE"
exec > >(tee "$EVIDENCE/boot.log") 2>&1
sdk="${ANDROID_HOME:?Hosted Android SDK root is unavailable}"
export PATH="$sdk/cmdline-tools/latest/bin:$sdk/emulator:$sdk/platform-tools:$PATH"
for dir in "$sdk/emulator" "$sdk/platform-tools"; do echo "$dir" >> "$GITHUB_PATH"; done
test -c /dev/kvm || { echo "Android hardware acceleration unavailable"; exit 1; }
sudo chgrp "$(id -gn)" /dev/kvm
sudo chmod g+rw /dev/kvm
test -r /dev/kvm && test -w /dev/kvm
# The Noble runner omits parts of the emulator's native audio, X11 and GL stack.
sudo apt-get -qq update
sudo apt-get -qq install --no-install-recommends -y libpulse0 libgl1 libegl1 libgl1-mesa-dri libnss3 \
  libasound2t64 libdbus-1-3 libx11-xcb1 libxcb-cursor0 libxcb-xinerama0 libxkbcommon-x11-0 \
  libxcomposite1 libxcursor1 libxdamage1 libxi6 libxtst6 libxrandr2 libxkbfile1 libvulkan1 libxcb-keysyms1 libxcb-icccm4 libxcb-image0 libxcb-render-util0
command -v sdkmanager
command -v avdmanager
df -h "$sdk" "$RUNNER_TEMP"
image='system-images;android-35;google_apis_playstore;x86_64'
# The hosted image supplies the SDK command-line tools, but not an emulator binary.
timeout 7m sdkmanager --sdk_root="$sdk" --install emulator platform-tools "$image"
for tool in emulator adb; do command -v "$tool"; done
# Show unresolved host libraries with the vendor library directories available.
# The emulator wrapper adds these directories before spawning its QEMU backend.
bundled="$(find "$sdk/emulator/lib64" -maxdepth 3 -type d -printf '%p:' | sed 's/:$//')"
for binary in "$sdk"/emulator/qemu/linux-x86_64/qemu-system-x86_64* "$sdk"/emulator/lib64/qt/plugins/platforms/libqxcb.so; do
  if [[ -f "$binary" ]]; then
    missing="$(LD_LIBRARY_PATH="$bundled" ldd "$binary" | awk '/not found/{print}')"
    # Qt display plugins are diagnostic only for a headless run. Startup is authoritative.
    if [[ -n "$missing" ]]; then echo "$binary unresolved libraries: $missing"; fi
  fi
done
emulator -no-window -version
emulator -accel-check
adb version
cat "$sdk/system-images/android-35/google_apis_playstore/x86_64/source.properties"
# Keep guest data on the roomier ephemeral volume, when the runner exposes one.
avd_parent="$RUNNER_TEMP"
available() { df -PB1 "$1" | awk 'END {print $4}'; }
if [[ -d /mnt && $(available /mnt) -gt $(available "$avd_parent") ]]; then
  avd_parent="/mnt/notch-ci-$GITHUB_RUN_ID"
  sudo install -d -o "$(id -u)" -g "$(id -g)" "$avd_parent"
fi
export ANDROID_AVD_HOME="$avd_parent/notch-avd"
mkdir -p "$ANDROID_AVD_HOME"
df -h "$ANDROID_AVD_HOME"
# The Google Play data partition and its initial writable overlay need guest disk space.
test "$(available "$ANDROID_AVD_HOME")" -gt 4294967296 || { echo 'Less than 4 GiB for guest data'; exit 1; }
avdmanager create avd --name notch_qa --package "$image" --device pixel_6 <<< no
test -f "$ANDROID_AVD_HOME/notch_qa.avd/config.ini"
sed -i '/^disk.dataPartition.size[[:space:]]*=/d' "$ANDROID_AVD_HOME/notch_qa.avd/config.ini"
echo 'disk.dataPartition.size=3072M' >> "$ANDROID_AVD_HOME/notch_qa.avd/config.ini"
emulator -list-avds
emulator -avd notch_qa -port 5554 -accel on -cores 2 -memory 2048 -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader >"$EVIDENCE/emulator.log" 2>&1 </dev/null &
timeout 4m bash -c 'adb wait-for-device && until [[ "$(adb shell getprop sys.boot_completed | tr -d "\r")" == 1 ]]; do sleep 2; done'
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
for animation in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$animation" 0; done
adb shell getprop ro.build.fingerprint
adb shell getprop ro.build.version.sdk
adb exec-out screencap -p >"$EVIDENCE/00-android-booted.png"
adb shell pm path com.android.chrome
adb shell dumpsys package com.android.chrome | awk '/versionName=/{print; found=1} END {exit !found}'
# Keep the virtual screen awake during Chrome install dialogs.
adb shell svc power stayon true
