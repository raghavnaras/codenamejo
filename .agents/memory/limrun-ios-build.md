---
name: Limrun iOS build
description: Xcode version and ONNX Runtime constraints for building Codename Jo on Limrun
---

Build Codename Jo on Limrun with Xcode 27 (`xcode@27`) rather than Xcode 26.4, keep ad-hoc signing enabled (do not pass `CODE_SIGNING_ALLOWED=NO` / `CODE_SIGNING_REQUIRED=NO`), and keep the ONNX Runtime dependency disabled until Microsoft restores `microsoft/onnxruntime-swift-package-manager` on GitHub.

**Why:** Although the README mentions Xcode 26.4+, `LocalModel.swift` uses iOS 27 SDK APIs (`MLXLanguageModel`, `#huggingFaceLanguageModel`, `PrivateCloudComputeLanguageModel`) that fail to compile on Xcode 26.4. Passing `CODE_SIGNING_ALLOWED=NO` strips simulator entitlements and causes Keychain writes (`OpenAIKeyService.save`) to fail with `errSecMissingEntitlement` (-34018), whereas Limrun's default ad-hoc signing (`CODE_SIGN_IDENTITY=-`) needs no developer team and enables simulator Keychain access. Separately, Microsoft's `onnxruntime-swift-package-manager` repository has returned 404 since November 2026; the user chose to temporarily disable the optional local Paradee voice (`#if canImport(OnnxRuntimeBindings)`) rather than pull binaries from a third-party mirror.

**How to apply:** Run `bash scripts/limrun-build-simulator.sh` (which selects `xcode@27`, injects a temporary simulator-only `Config/Local.xcconfig`, and restores it on exit). When Microsoft restores the official ONNX Runtime SwiftPM repo, uncomment `onnxruntime` in `project.yml` to re-enable Paradee local voice without changing `ParadeeTTS.swift`.
