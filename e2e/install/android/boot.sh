#!/usr/bin/env bash
set -euo pipefail
mkdir -p "$EVIDENCE"
exec > >(tee "$EVIDENCE/boot.log") 2>&1
sdk="$ANDROID_HOME"
export PATH="$sdk/cmdline-tools/latest/bin:$sdk/emulator:$sdk/platform-tools:$PATH"
for dir in "$sdk/emulator" "$sdk/platform-tools"; do echo "$dir" >> "$GITHUB_PATH"; done
test -c /dev/kvm || { echo "Android hardware acceleration unavailable"; exit 1; }
sudo chgrp "$(id -gn)" /dev/kvm
sudo chmod g+rw /dev/kvm
emulator -accel-check
image='system-images;android-35;google_apis_playstore;x86_64'
timeout 6m sdkmanager "$image"
cat "$sdk/system-images/android-35/google_apis_playstore/x86_64/source.properties"
export ANDROID_AVD_HOME="$RUNNER_TEMP/notch-avd"
mkdir -p "$ANDROID_AVD_HOME"
avdmanager create avd --name notch_qa --package "$image" --device pixel_6 <<< no
emulator -avd notch_qa -port 5554 -accel on -cores 2 -memory 2048 -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect >"$EVIDENCE/emulator.log" 2>&1 </dev/null &
timeout 4m bash -c 'adb wait-for-device && until [[ "$(adb shell getprop sys.boot_completed | tr -d "\r")" == 1 ]]; do sleep 2; done'
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
for animation in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$animation" 0; done
adb shell getprop ro.build.fingerprint
adb shell getprop ro.build.version.sdk
adb shell pm path com.android.chrome
adb shell dumpsys package com.android.chrome | awk '/versionName=/{print; found=1} END {exit !found}'
# Keep the virtual screen awake during Chrome install dialogs.
adb shell svc power stayon true
