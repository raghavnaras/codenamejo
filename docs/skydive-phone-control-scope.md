# Scope: user-directed phone control with Skydive

## Purpose

Let someone tell Jo what to do in another iPhone app, then have Jo observe the screen,
carry out the requested steps, and report what happened. For example: “Open Maps and
search for the restaurant in that email.”

This document scopes a proposed integration with [Skydive for iOS](https://github.com/anandx/skydive-ios).
It does not add phone-control code or commit Jo to a particular release date.

## Proposed direction

Keep Jo as the user-facing assistant and investigate integrating Skydive's `CellUse`
phone-control runtime into Jo's existing iPhone app. Do not embed or launch the Skydive
app as a separate product. Jo should keep its existing voice session, account, history,
and confirmation experience; Skydive would provide the native device connection and
screen/input runtime.

The first implementation decision is whether Jo's current GPT Live tool route can
delegate phone actions to `CellUseRuntime` without adding a second voice conversation
or model. The Skydive documentation describes a host-supplied agent and a runtime that
receives fresh frames and delivers input. A short on-device feasibility spike must
prove the adapter boundary before production work begins. If this cannot preserve
Jo's single voice path, stop and review the architecture before proceeding.

## User experience

1. The user starts a phone-control session from Jo with a clear, explicit control.
2. On first use, Jo explains screen and microphone sharing, required iOS setup, and
   any network-extension approval. The user completes device pairing and grants
   required permissions.
3. Jo shows a persistent active state with obvious pause and stop controls. If the
   connection, fresh screen, or input readiness is lost, Jo stops sending actions and
   explains what needs attention.
4. The user gives a spoken task. Jo acts in short steps, checks a fresh screen after
   each action, and tells the user what it can verify. It does not claim success from
   an input-delivery acknowledgment alone.
5. Before an action that sends, buys, deletes, submits, changes security settings, or
   otherwise has a meaningful external effect, Jo describes the exact action and waits
   for the user's confirmation. A screen that merely displays a button or instruction
   is never confirmation.
6. The user can interrupt, pause, or stop at any point. Stop cancels queued input and
   closes the active control session.

## Proposed first release

Include only a user-started, supervised iPhone session:

- Start, pause, resume, and stop controls with visible sharing and connection state.
- Pairing and setup states surfaced in Jo rather than hidden behind silent retries.
- Read the current screen and use bounded tap, swipe, and non-sensitive text-entry
  actions supported by the runtime.
- Re-observe the screen after each delivered action; stop when the target or result is
  ambiguous, the session becomes stale, or delivery is uncertain.
- Use Jo's existing confirmation behavior for consequential actions.
- Keep diagnostics limited to redacted action categories, outcomes, and timings. Do
  not persist screen frames, transcripts, typed values, coordinates, or temporary
  pairing codes.

## Not in the first release

- Scheduled, background, or unattended actions; automatic action on notifications;
  or a persistent always-listening phone-control service.
- Passwords, passcodes, one-time codes, payment details, purchases, or actions that
  bypass an app's own authentication or confirmation.
- Destructive actions, security-setting changes, or final submissions without a
  separate, explicit confirmation immediately before execution.
- Supporting every app or guaranteeing that a visual target is always identified
  correctly.
- Mac Catalyst, watchOS, or control of another person's device.

## Feasibility gates

Resolve these before committing to an implementation:

1. **Minimum OS.** Jo currently targets iOS 26.4. Skydive's runtime integration
   documentation says the native phone-control adapter targets iOS 27. Determine
   whether the runtime can be isolated to iOS 27 while preserving Jo's existing
   install base. If it cannot, changing Jo's deployment target is a separate product
   decision; do not silently raise it.
2. **Signing and distribution.** The documented embedded setup needs a Packet Tunnel
   Network Extension target, matching paid-team signing, user approval of the VPN
   configuration, Developer Mode, and device pairing. Verify the required entitlement,
   provisioning, App Store eligibility, and review implications with a physical
   device and the intended distribution path.
3. **Voice/tool boundary.** Prototype one request from Jo's active voice session
   through the runtime and back to Jo, without starting a second voice/model session.
   Confirm cancellation and fresh-frame handling.
4. **Device support.** The simulator cannot establish the required phone-control
   behavior. Verify setup, recovery, pause, stop, and action-result observation on a
   physical iPhone running a supported OS.
5. **Dependency and notices.** Pin a reviewed Skydive/CellUse source revision, inspect
   its transitive native dependencies and licenses, and include required Apache-2.0
   notices and third-party notices. The linked project describes itself as an
   unofficial project, not affiliated with Apple or OpenAI.
6. **Privacy disclosure.** Confirm exactly which screen and microphone data Jo sends,
   to which provider, and for how long. Update Jo's consent copy and privacy disclosure
   before enabling sharing. Visible notifications and content from other apps may be
   included in captured screens.

If a gate fails, keep phone control out of the shipped app and present the blocker
before choosing a materially different approach.

## Acceptance criteria for the initial implementation

- A user can start and stop a phone-control session from Jo, and sharing status stays
  visible while it is active.
- A user can complete setup or pairing with clear recovery guidance; denial or
  unsupported OS does not leave a session appearing active.
- Jo can complete a small supervised task in a test app using fresh observations and
  can accurately report an unsuccessful or uncertain result.
- Consequential actions remain behind an explicit confirmation that names the action.
- Pause and stop prevent further input; stopping also cancels queued work and releases
  the device connection and tunnel when no longer needed.
- Screen content, typed values, coordinates, and pairing codes are absent from saved
  diagnostics.
- Tests cover the action/confirmation boundary, stale or missing observations,
  cancellation, reconnection, and permission/setup failures.
- Physical-device verification covers at least app navigation, text entry into a
  non-sensitive field, interruption, and stop/recovery.

## References

- [Skydive iOS project](https://github.com/anandx/skydive-ios)
- [Runtime integration](https://github.com/anandx/skydive-ios/blob/main/Docs/runtime-integration.md)
- [Connection and pairing](https://github.com/anandx/skydive-ios/blob/main/Docs/connection.md)
- [Embedded tunnel requirements](https://github.com/anandx/skydive-ios/blob/main/Docs/embedded-tunnel.md)
- [Skydive license](https://github.com/anandx/skydive-ios/blob/main/LICENSE)
- [Apple: Enabling Developer Mode on a device](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)
