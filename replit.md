# Codename Jo — Replit Development Guide

Replit is the primary development environment for Codename Jo going forward. All Swift editing, cloud iOS builds, simulator previews, and XCTest runs are driven from here via Limrun; a Mac with Xcode is only needed when sideloading directly to a physical iPhone (or distributing via Apple signing).

## How to build, preview, and test on Replit

- **Live Preview (`Start application` workflow, port 5000):** Serves `tools/limrun-preview/`, which embeds the live Limrun iOS Simulator via `@limrun/ui` (`<RemoteControl />`) and provides toolbar buttons for **Rebuild & Hot Reload**, **Build Logs**, and **Stop Instances**.
- **Build & hot-reload from Shell:** `bash scripts/limrun-build-simulator.sh`
  - Uses the `LIM_API_KEY` Replit Secret.
  - Selects Xcode 27 (`xcode@27`), required by the iOS 27 SDK APIs in `CodenameJo/Services/LocalVoice/LocalModel.swift`.
  - Writes a temporary simulator-only `Config/Local.xcconfig` (and restores/removes it on exit), excludes `.env` files and `tools/limrun-preview/` from source sync, generates `CodenameJo.xcodeproj` remotely via XcodeGen, and builds with `--hot-reload`.
- **Run automated tests:** `lim xcode test` (runs `CodenameJoTests` / `CodenameJoUITests` on Limrun's cloud Mac).
- **Drive the live simulator:** `lim ios element-tree`, `lim ios tap-element`, `lim ios screenshot`, `lim ios app-log`.
- **Clean up cloud instances when idle:** Click **Stop Instances** in Preview, or run `lim ios delete` and `lim xcode delete`.

## Project conventions & notes

- Follow `PRINCIPLES.md` and `AGENTS.md` for app architecture and connector changes (`docs/adding-a-connector.md`).
- `project.yml` is the source of truth for Xcode targets and SwiftPM dependencies; `CodenameJo.xcodeproj` and `Config/Local.xcconfig` are gitignored.
- **Temporary ONNX Runtime workaround:** `microsoft/onnxruntime-swift-package-manager` is currently returning 404 on GitHub, so `onnxruntime` is commented out in `project.yml` and `CodenameJo/Services/LocalVoice/ParadeeTTS.swift` is guarded with `#if canImport(OnnxRuntimeBindings)`. Uncommenting `onnxruntime` in `project.yml` re-enables the local Paradee voice once Microsoft restores the repo.
