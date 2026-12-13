# Newest web platform capability APIs (non-LLM) for AI-powered everyday features, December 2026

Scope note: this covers capability APIs only. Built-in AI and ML runtimes (Prompt API, WebNN, transformers.js) belong to another researcher. Browser versions in play as of mid-December 2026: web.dev's October 2026 roundup names Chrome 155/156, Firefox 158/159 and Safari 27.1/27.2 as the stable releases that month ([web.dev, Oct 2026](https://web.dev/blog/web-platform-10-2026)). Safari 27 was announced at WWDC26 ([WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)).

How sourcing works here: claims I verified in this session carry inline links. Statuses I know from background knowledge but did **not** re-verify are in each section's **Gaps** and are marked "unverified". The report writer should treat those as likely, not confirmed.

## Media and capture (WebCodecs, Insertable Streams, Element/Region Capture, getDisplayMedia, Captured Surface Control, camera controls, Shape Detection)

### Takeaway
Screen-capture APIs (Element Capture, Region Capture, Captured Surface Control) are desktop-only and mostly Chromium-only. Of all the areas here, they are the most open for new AI features: "watch this part of my screen and coach me", or narrated tutorials. WebCodecs is now in Safari too; Safari 27 fixed WebCodecs and ImageCapture bugs, which shows the work there is still moving. WebRTC is an Interop 2026 focus area.

### Cited Findings
- **Element Capture** (`RestrictionTarget.fromElement()` + `track.restrictTo()`) limits a tab capture to one DOM element and its descendants. Content that overlaps it, such as notifications or speaker notes, is left out. **Region Capture** (`CropTarget.fromElement()` + `track.cropTo()`) crops the capture to an element's bounding box. MDN says both are "only supported on desktop browsers". For Element Capture, the target must form a stacking context (`isolation: isolate; transform-style: flat`). — [MDN Element/Region Capture](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Capture_API/Element_Region_Capture)
- The Element Capture Intent-to-Ship notes that "other browser vendors have not indicated an intention to implement and ship this feature" (Chromium-only). — [blink-dev Intent to Ship: Element Capture](https://groups.google.com/a/chromium.org/g/blink-dev/c/WYQ4juHM4HM/m/Dajp3IfcCQAJ)
- **Captured Surface Control** lets the capturing page scroll and zoom the captured tab. It is available from Chrome 136, desktop only. — [Chrome for Developers: Captured Surface Control](https://developer.chrome.com/docs/web-platform/captured-surface-control); approval thread: [blink-dev I2S](https://www.mail-archive.com/blink-dev@chromium.org/msg13135.html)
- `ImageCapture.grabFrame()` can pull a single frame from a capture track as an `ImageBitmap`. — [MDN Element/Region Capture](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Capture_API/Element_Region_Capture)
- Safari 27 made `ImageCapture` queue `takePhoto()`/`applyConstraints()` calls instead of reconfiguring the capture session concurrently. It also fixed `VideoDecoder` output order for B-frame video and NV12 `VideoFrame` colour range. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)
- Safari 26.4 fixed WebCodecs H.264 frame output order and AV1 sequence-header parsing. It also added **capturing audio from multiple microphones at once** in WebRTC (macOS), and on iOS it made `MediaDeviceInfo`, `DeviceMotionEvent` and `DeviceOrientationEvent` secure-context only. — [WebKit Safari 26.4](https://webkit.org/?p=17862)
- Safari 27 WebRTC additions: `RTCRtpReceiver.jitterBufferTarget`, a `targetLatency` setting on receivers, `RTCRtpCodec` inspection and configuration, and video source width and height in stats. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)
- WebRTC is an Interop 2026 focus area: it finishes the Interop 2025 tests that were still failing. — [web.dev Interop 2026](https://web.dev/blog/interop-2026)
- Media pseudo-classes (`:playing`, `:paused`, `:buffering` and so on, on `<audio>`/`<video>`) are an Interop 2026 focus area. — [web.dev Interop 2026](https://web.dev/blog/interop-2026)
- WebVTT is an Interop 2026 *investigation* area. — [web.dev Interop 2026](https://web.dev/blog/interop-2026)

### Inferences
- **Element Capture plus a vision or LLM model** makes a "screen coach" possible: capture only the slide or editor element, run OCR or a model on frames, and give live feedback. This fits Speaking Coach (watch your own slide deck while you rehearse) and Hands-free. It needs desktop Chrome or Edge; there is no phone path.
- **Captured Surface Control** would let a voice or gesture assistant scroll and zoom a *captured* tab, such as a recipe or document in another tab, from inside Singularity. This extends Hands-free beyond Singularity's own pages. It is desktop Chromium only.
- Multi-mic capture in Safari 26.4 (macOS) suggests speaker separation or diarization for a meeting or interview coach is becoming feasible on Mac.

### Gaps
- **WebCodecs** cross-browser status: I did not re-verify it this session. Unverified: Chrome 94+, Safari 16.4+ (video; AudioEncoder/Decoder later), Firefox 130 desktop, and Baseline status uncertain. Unlocks frame-accurate, zero-copy video pipelines: in-browser highlight reels of a workout, or encoding an annotated "form replay" clip for sharing without a server.
- **MediaStreamTrack Insertable Streams / Breakout Box** (`MediaStreamTrackProcessor`/`Generator`): unverified. Chromium has shipped it on the main thread since Chrome 94. Safari ships `VideoTrackGenerator`/`MediaStreamTrackProcessor` in workers only (the spec shape), and Firefox status is unclear. Unlocks a real-time "virtual camera" (AI background, beauty or relight, live captions burned into the stream) that can feed WebRTC.
- **Camera controls through getUserMedia**: unverified. Pan/tilt/zoom has shipped in Chrome since 87 on supported webcams. Chrome exposes `backgroundBlur` (read-only platform effect on Windows/ChromeOS/macOS) and `configurationchange`, with proposals for `faceFraming`, `eyeGazeCorrection` and `lighting`. On Safari, macOS/iOS Control Center video effects are applied by the OS, not exposed to the page. A Chrome milestone for 2026 face framing / gaze correction was not found. Unlocks auto-framing coaches: the app tells a PTZ webcam to follow the person doing push-ups.
- **Shape Detection API** (BarcodeDetector, FaceDetector, TextDetector): unverified. BarcodeDetector ships in Chrome on Android, ChromeOS and macOS (not Windows/Linux desktop), and Safari has not shipped it. FaceDetector and TextDetector remain behind a flag. Unlocks instant label, receipt and pill-bottle scanning ("what's this?"), but needs a WASM fallback (for example a ZXing port) for cross-browser use.
- **Getting the display-media improvements** (`preferCurrentTab`, `selfBrowserSurface`, `surfaceSwitching`, `systemAudio`, `monitorTypeSurfaces`): Chromium has them, but other browsers' support was not verified.
- **AudioWorklet / Web Audio advances**: AudioWorklet is Baseline (unverified). I found no 2026-specific Web Audio additions such as `AudioContext.setSinkId` or render-capacity metrics in the sources read.

## Spatial and devices (WebXR on Android/Quest/Vision Pro, WebHID, Serial, Bluetooth, USB, NFC, sensors, Gamepad, Window Management)

### Takeaway
Full WebXR AR with hit test, hand input, anchors, depth sensing and light estimation is real on Chrome for Android XR headsets. Apple's spatial web in 2026 is centred on the `<model>` element and "immersive website environments" in visionOS 27, not WebXR immersive-ar. Raw camera access in WebXR is still a Community Group draft. Hardware APIs (HID, Serial, USB, Bluetooth, NFC) remain Chromium-only and are absent on iOS.

### Cited Findings
- Chrome on Android XR supports the WebXR Device API, AR Module, Gamepads Module, Hit Test, Hand Input, Anchors, Depth Sensing and Light Estimation. Hand input is the *default* input on Android XR. Depth sensing there is **stereoscopic** (two depth maps, one per eye). All WebXR APIs need a "3D mapping and camera tracking" permission, and face, eye and hand data are separately permission-gated. — [Android Developers: WebXR on Android XR](https://developer.android.com/develop/xr/web)
- The WebXR Depth Sensing module had a W3C Working Draft dated 25 August 2026. The Raw Camera Access draft is still a Community Group Report (dated 11 Dec 2025), "not yet stable across browsers". — reported via search summary of [W3C/immersive-web and a 2026 overview](https://tobias-weiss.org/content/webxr-ai-2026-platform-state/) (secondary source, so verify)
- visionOS 27 adds **immersive website environments**: a `<model>` element plus one JavaScript call enters an immersive mode, "like the Fullscreen API does for video". `<model>` now also ships on iOS, iPadOS and macOS. `<img controls>` gives native spatial and panorama photo viewing in visionOS 27. WebXR changes in Safari 27 were limited to a viewport fix, and immersive-ar and hand tracking were not mentioned. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)
- Safari 27 adds WebGPU `clip_distances` in WGSL, plus linear colour spaces `srgb-linear` and `display-p3-linear` for Canvas and WebGL. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)
- Safari 26.4 adds the **Keyboard Lock API** via `requestFullscreen({ keyboardLock: "browser" })` and reports auxiliary mouse buttons (`MouseEvent.button` 3 and above). — [WebKit Safari 26.4](https://webkit.org/?p=17862)
- iOS Safari does not support Web Bluetooth, WebUSB or Web NFC. — [MagicBell iOS PWA guide](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide); conflicting claim of "partial" Web Bluetooth in [Habr, Jan 2026](https://habr.com/en/articles/989862) (unverified and likely wrong)
- Chrome 143 added a **Web Smart Card API** for Isolated Web Apps only (PC/SC access). — [Chrome 143 release notes](https://developer.chrome.com/release-notes/143)
- Conflict: a secondary wiki claims "Safari 18 ships navigator.xr with immersive-vr and immersive-ar across iOS 18…", per the [search result summary](https://hivebook.wiki/wiki/webxr-browser-api-for-vr-and-ar). This conflicts with WebKit's own posts, which mention no immersive-ar. I believe it is wrong: Safari's WebXR is visionOS immersive-vr. Do not rely on it.

### Inferences
- **Android XR + WebXR depth + hand input + MediaPipe** would allow a "spatial Rep Coach" or a "measure my room / will this fit" tool with depth occlusion. Hand-joint poses come natively from WebXR, so no MediaPipe hands is needed inside XR.
- On Apple platforms, the shareable spatial move is **`<model>` (USDZ) on iPhone, iPad, Mac and Vision Pro**. For example, AI-generated 3D (image→3D on the server) could be shown as a `<model>` the visitor can spin, with an "immersive" button on Vision Pro. This reaches iPhones without WebXR.
- Hardware APIs suit desktop and Android "maker" features: a Web Serial/Bluetooth heart-rate strap feeding Pulse to cross-check camera rPPG, or a WebHID foot pedal or Stream Deck for Hands-free. They will never reach iPhone.

### Gaps
- **Quest Browser** WebXR features (immersive-ar passthrough, hand tracking, hit test, anchors, mesh/plane detection, depth): not verified this session. Unverified background: the Meta Quest Browser supports hand tracking, passthrough AR, anchors and plane/mesh detection.
- **Chrome on Android phones (ARCore)**: unverified. immersive-ar, hit-test, DOM overlay, anchors, light estimation and depth sensing (CPU-optimized) are shipped. Raw camera access (`camera-access` feature) shipped in Chrome 107 on Android. Verify against chromestatus.
- **Vision Pro WebXR**: unverified. Safari on visionOS 2+ ships immersive-vr with transient-pointer (gaze-and-pinch) input and hand tracking, but no immersive-ar.
- **WebHID, Web Serial, WebUSB, Web Bluetooth**: unverified. These are Chromium desktop, with Web Serial over Bluetooth RFCOMM on Android since Chrome 138 or so, and Web Bluetooth on Android. Firefox and Safari have declined (standards positions "negative"). **WebNFC**: Chrome Android only.
- **Generic Sensor APIs** (Accelerometer, Gyroscope, AbsoluteOrientationSensor): unverified. Chromium-only. Safari offers only DeviceMotion/DeviceOrientation (with permission prompt on iOS; secure-context-only from 26.4, as cited above).
- **Gamepad API**: unverified. Baseline. Haptics (`vibrationActuator`) are Chromium plus partial elsewhere.
- **Window Management (multi-screen placement)**: unverified. Chromium desktop only (since Chrome 100). Unlocks "presenter view on laptop, AI teleprompter on second monitor" for Speaking Coach.

## App capabilities (storage, files, background, notifications, UI primitives, realtime)

### Takeaway
In 2025-2026 the big cross-browser wins are UI primitives: view transitions (including cross-document), popover/dialog improvements, anchor positioning, scroll-driven animations (now Baseline with Firefox 159) and scroll snap. WebTransport is the realtime one; it landed in Safari 26.4 and is an Interop 2026 focus area. Background and OS-integration APIs (File System Access, File Handling, Background Fetch/Sync, Periodic Sync, Idle Detection, Compute Pressure, Local Fonts, EyeDropper, Contact Picker) remain Chromium-only.

### Cited Findings
- **Interop 2026 focus areas** (announced 12 Feb 2026): anchor positioning; container style queries; dialogs and popovers (`closedby`, `:open`, `popover="hint"`); scroll-driven animations; view transitions (same-document improvements, `blocking="render"`, `<link rel="expect">`, `:active-view-transition-type()`, **cross-document transitions**); `attr()`; `contrast-color()`; custom highlights; fetch uploads and ranges (streaming request bodies); IndexedDB `getAllRecords()`; JSPI for Wasm; media pseudo-classes; Navigation API (`precommitHandler`); scoped custom element registries; scroll snap; `shape()`; web compat; WebRTC; **WebTransport**; CSS `zoom`. Investigation areas: accessibility testing, JPEG XL, mobile testing, WebVTT. — [web.dev Interop 2026](https://web.dev/blog/interop-2026)
- Interop 2025 closed with every participating browser at or above 98%. — reported via [search summary of the Interop 2026 launch coverage](https://particlenews.pages.dev/story/interop-2026-launches-with-crossbrowser-priorities-from-apple-google-microsoft-mozilla-and-igalia) (secondary)
- **WebTransport in Safari 26.4**: bidirectional streams and datagrams over HTTP/3/QUIC, with HTTP/2/TCP fallback. — [WebKit Safari 26.4](https://webkit.org/?p=17862)
- WebTransport, October 2026: Chrome 156 allows custom HTTP request headers in `WebTransportOptions` and reading the server's response headers. Firefox 158 adds `getStats()` and `supportsReliableOnly`. — [web.dev Oct 2026](https://web.dev/blog/web-platform-10-2026)
- **Notifications `navigate` option**, which sets the URL opened when a notification is clicked: Firefox 158, and "Safari already supports this". — [web.dev Oct 2026](https://web.dev/blog/web-platform-10-2026)
- **Scroll-driven animations** reached Baseline Newly available with Firefox 159 (October 2026). Scoped custom element registries also became Baseline with Firefox 159, and CSS typed arithmetic with Firefox 158. — [web.dev Oct 2026](https://web.dev/blog/web-platform-10-2026)
- In Safari 26.4, scroll-driven animations run on the compositor thread. Safari 26.4 also added CSS Grid Lanes (masonry), byte streams/BYOB and `for await…of` over ReadableStream. — [WebKit Safari 26.4](https://webkit.org/?p=17862)
- Safari 27: **Service Worker static routing API**; dedicated workers inside shared workers; transferable streams; `ReadableStream.from()`; WebAssembly JSPI; customizable `<select>`; transform-aware anchor positioning; Cookie Store `maxAge`. View transitions got fixes only. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)
- Safari 26.5 adds `:open` and `ToggleEvent.source` (which element opened a popover), plus the `Origin` API. — [WebKit Safari 26.5](https://webkit.org/?p=17938)
- Safari 26.2 adds `field-sizing`, `random()`, `sibling-index()`/`sibling-count()` and anchor-positioning `flip-x`/`flip-y`. — [WebKit Safari 26.2 (search summary)](https://webkit.org/?p=17640)
- Chrome 143 adds `@container anchored(fallback)` (styling based on which anchor fallback is used), and Chrome begins deprecating XSLT. — [Chrome 143 release notes](https://developer.chrome.com/release-notes/143)
- JPEG XL: on by default in Chrome 155 and Firefox 158. — [web.dev Oct 2026](https://web.dev/blog/web-platform-10-2026)

### Inferences
- **Cross-document view transitions** going Interop means MPA-style page morphs will work across all engines in 2026. One idea: a "camera → result" transition in which the captured frame morphs into the AI-generated image on the share page (`/r/<slug>`), which helps "jaw-drop" on link open.
- **WebTransport datagrams** in every engine make low-latency streaming of pose or landmark data to a server viable. That enables multiplayer coaching (a live "rep race" between two phones) or streaming mic audio to a server-side voice model without WebRTC's complexity. Hono would need an HTTP/3 front (for example Caddy or Cloudflare); note as a hosting cost.
- **`popover="hint"` + anchor positioning** suit lightweight AI "coach tips" anchored to the on-screen skeleton or a UI element, with no library.
- **Streaming fetch uploads** (Interop 2026) let audio or video chunks stream to the server's provider layer as they are recorded, which lowers latency for voice cloning or transcription round trips.

### Gaps
Statuses below are unverified this session; they are background knowledge for the writer to check.
- **File System Access API** (`showOpenFilePicker`, `showSaveFilePicker`, `showDirectoryPicker`): Chromium desktop only. **OPFS** (`navigator.storage.getDirectory()`, sync access handles in workers): Baseline across Chrome, Firefox and Safari. Unlocks storing large on-device model weights, recorded sessions and "workout videos never leave the device".
- **File Handling API** (`file_handlers` in the manifest): Chromium desktop installed PWAs only. Unlocks "open this PDF / audio with Singularity" for Speaking Coach.
- **Web Share Level 2** (`navigator.share({files})`): Safari, Chrome Android and Chrome desktop (Windows/ChromeOS/macOS); no Firefox desktop. **Share Target**: Chromium installed PWAs only (Android, ChromeOS); not iOS. Unlocks "share a photo to Singularity → AI does X".
- **Background Fetch, Background Sync, Periodic Background Sync**: Chromium only. Unlocks downloading a model pack in the background, or a nightly "posture summary" job.
- **Push + Notifications**: cross-browser; on iOS only for Home-Screen web apps (16.4+), plus Declarative Web Push (Safari 18.4+). **Badging API**: Chromium desktop PWAs plus iOS Home-Screen apps (16.4+).
- **Contact Picker**: Chrome Android only. **Local Font Access**: Chromium desktop only. **EyeDropper**: Chromium desktop only (an AI palette or "match this colour" tool). **Idle Detection**: Chromium only (Mozilla and WebKit oppose); could drive Desk Guardian "you've been away, pause the timer". **Compute Pressure** (`PressureObserver`): Chromium since 125. It could let the app adapt model fps or resolution, which suits latestWins throttling.
- **Web Locks**: Baseline. **Storage Buckets API**: Chromium only (since 122). It would allow separate eviction policies for model caches and user history.
- **Screen Wake Lock**: Baseline (Safari 16.4+, Firefox 126+). It works in iOS Home-Screen apps since 18.4 (per a search-result summary of a 2026 guide; also unverified).
- **Speculation Rules** (prerender and prefetch): Chromium only; Safari and Firefox have not shipped it.
- **Popover** is Baseline 2024 and **anchor positioning** reached all three engines in 2025-2026 (Firefox shipped later). The writer should confirm anchor positioning's Baseline date.
- **WebRTC data channels**: Baseline for years; still the only peer-to-peer path.

## Identity and payments (Passkeys/WebAuthn, FedCM, Digital Credentials, Payment Request)

### Takeaway
The headline is the **Digital Credentials API**: it shipped in Chrome 141 (Oct 2025) and Safari 26.0, and supports both the OpenID4VP and ISO 18013-7 mdoc protocols. A web app can now request verified attributes such as "over 18" from a mobile driver's licence or ID in a phone wallet. WebAuthn gained PRF in Safari 26.4, which enables passkey-derived encryption keys.

### Cited Findings
- The Digital Credentials API has been on by default since **Chrome 141**, with a same-device flow on Android and a cross-device flow from desktop Chrome. It is protocol-agnostic and supports `openid4vp` and `org-iso-mdoc` (ISO 18013-7 Annex C). Apple introduced support in **Safari 26.0**, and iOS 26 extends it to Chrome and other browsers on iOS. — [Chrome blog: Digital Credentials API shipped](https://developer.chrome.com/blog/digital-credentials-api-shipped)
- Chrome 143 ran an origin trial for **Digital Credentials issuance**, which lets a site such as a university, government or bank provision a credential into a wallet. — [Chrome 143 beta](https://developer.chrome.com/blog/chrome-143-beta)
- Safari 27 renames `DigitalCredentialRequest` → `DigitalCredentialGetRequest`, filters out unknown protocols with a warning instead of throwing, and defines which credential types can share one `get()` request. Safari 26.4 made user mediation implicitly required for Digital Credentials. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/); [WebKit Safari 26.4](https://webkit.org/?p=17862)
- Safari 26.4 adds the **WebAuthn PRF extension** and CTAP PIN/UV Auth Protocol 2. — [WebKit Safari 26.4](https://webkit.org/?p=17862)

### Inferences
- **Age or identity gating without accounts:** Digital Credentials could prove "18+" or "real person" before a high-risk action. Voice cloning is the obvious one: it would strengthen the existing consent guardrail by binding a cloned voice to a verified human, not only to `x-client-id`. Only `age_over_18`-style selective disclosure is needed; the server must decrypt and verify the mdoc or OpenID4VP response.
- **Passkey PRF** (Chrome and Safari) can derive a per-user encryption key, which allows end-to-end encrypted history sync (rep, pulse and posture history) across devices, with the server holding only ciphertext.

### Gaps
- **Passkey 2025-2026 improvements** in Chrome (conditional create, signal API `PublicKeyCredential.signalUnknownCredential`, related origins, immediate mediation): not verified this session.
- **FedCM** status: unverified. Chromium shipped it, Firefox is prototyping, Safari has not shipped. Lower relevance; Singularity has no login.
- **Payment Request API**: unverified. Chromium plus Safari (Apple Pay); Firefox has not shipped. Relevant only if tips or paid generation credits are added.
- Whether Safari supports `org-iso-mdoc` or only `openid4vp`/Apple's own flow was not confirmed. Neither was Firefox's position on Digital Credentials.

## Which APIs are new or newly cross-browser in 2025-2026?

### Takeaway
"Newly cross-browser" in 2025-2026 is dominated by UI and CSS primitives plus WebTransport, WebAssembly JSPI and streams. The capability frontier (screen-capture control, hardware, background work, OS integration) is still Chromium-led. Apple's 2026 bets are `<model>` / immersive environments, Digital Credentials and quality fixes. Safari 27 has 58 new features and 525 fixes.

### Cited Findings
- Interop 2026's 20 focus areas, listed above, include WebTransport, WebRTC, cross-document view transitions, popover/dialog, anchor positioning, scroll-driven animations, scroll snap, the Navigation API, streaming fetch uploads and JSPI. — [web.dev Interop 2026](https://web.dev/blog/interop-2026)
- Safari 27 has 58 new features and 525 fixes, described as the largest batch of fixes in recent Safari history. — [WebKit WWDC26 (search summary)](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)
- WebTransport: Safari 26.4 (March 2026). Chrome and Firefox have long shipped it and were extending it in October 2026. — [WebKit Safari 26.4](https://webkit.org/?p=17862); [web.dev Oct 2026](https://web.dev/blog/web-platform-10-2026)
- WebAssembly JSPI: Safari 27, and an Interop 2026 area. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/); [web.dev Interop 2026](https://web.dev/blog/interop-2026)
- Digital Credentials: Chrome 141 + Safari 26.0 (late 2025). — [Chrome blog](https://developer.chrome.com/blog/digital-credentials-api-shipped)
- Scroll-driven animations and scoped custom element registries became Baseline Newly available with Firefox 159 (Oct 2026). — [web.dev Oct 2026](https://web.dev/blog/web-platform-10-2026)
- Safari 26.5 (May 2026) and 26.6 (July 2026) were small releases. 26.6's only new feature was `compileOptions` for Wasm streaming compilation. — [WebKit Safari 26.5](https://webkit.org/?p=17938); [WebKit Safari 26.6](https://webkit.org/?p=18178)

### Inferences
- For a "works for anyone with a link" product, the newly safe-to-use cross-browser features are view transitions, popover/anchor UI, scroll-driven animation, WebTransport and the streams improvements. Chromium-only capabilities (Element Capture, Captured Surface Control, Web Serial/HID/Bluetooth, File System Access, Idle Detection, Compute Pressure, EyeDropper, Window Management) should be **progressive enhancements** with a clear fallback, consistent with the existing Translator/Document PiP pattern.

### Gaps
- I could not read the remainder of the web.dev October 2026 post (≈47k characters unread). I did not find November or December 2026 roundups (`/blog/web-platform-11-2026` returned 404), so Chrome 157-158 and Safari 27.2 changes are not covered here. Safari 27.2 is reported to refine Customizable Select and rename a Grid Lanes property ([search summary of WebKit news](https://webkit.org/blog/category/news/)).
- Live Interop 2026 dashboard scores were not checked.

## iOS Safari limits that would block a feature on phones

### Takeaway
On iPhone, plan for: no WebXR at all (only `<model>`/AR Quick Look), no Web Bluetooth, USB, NFC, Serial or HID, and no File System Access pickers, Background Sync/Fetch, Idle Detection, Share Target or Contact Picker. Push and Badging work only after "Add to Home Screen", and every push must show a visible notification. Getting full background camera or mic processing is also not possible, though WebTransport, WebCodecs, WebGPU and Digital Credentials are now usable.

### Cited Findings
- iOS Safari lacks Web Bluetooth, WebUSB and Web NFC. — [MagicBell guide](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide); [firt.dev iOS PWA notes](https://firt.dev/notes/pwa-ios/)
- Web Push works on iOS 16.4+ **only for Home-Screen web apps**. Silent push is not allowed; every push must show a notification. — [MagicBell guide](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)
- iOS 26 opens Home-Screen sites as web apps by default. iOS 18.4 added Declarative Web Push and Screen Wake Lock for Home-Screen web apps. — per search-result summary of [slightfuture.com 2026 PWA guide](https://slightfuture.com/webdev/progressive-web-apps-2026/) (secondary, so verify)
- EU: Apple planned to remove Home-Screen web apps in the EU in iOS 17.4. — [Apple Developer Forums thread](https://developer.apple.com/forums/thread/748160). Conflict: some secondary sources still say EU PWAs cannot use push. My background knowledge (unverified this session) is that Apple reversed this before 17.4 shipped, so EU Home-Screen apps keep push. Verify before stating.
- iOS 26.4: `DeviceMotionEvent`/`DeviceOrientationEvent` and `MediaDeviceInfo` are secure-context only. — [WebKit Safari 26.4](https://webkit.org/?p=17862)
- Safari's spatial path is `<model>` (now on iOS, iPadOS and macOS in Safari 27) rather than WebXR AR. — [WebKit WWDC26](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)
- Digital Credentials work on iOS 26 in Safari *and* other iOS browsers. — [Chrome blog](https://developer.chrome.com/blog/digital-credentials-api-shipped)

### Inferences
- Phone-first coach features (Rep Coach on the floor) should rely only on getUserMedia + WebGL/WebGPU + Web Audio + Wake Lock. Any "remind me later" or "daily streak" nudge requires an installed Home-Screen app on iOS; offer an "Add to Home Screen" step tied to the streak feature.
- AR on iPhone means generating a USDZ (or GLB→USDZ) server-side and presenting it with `<model>` or AR Quick Look, not WebXR.

### Gaps
- Unverified: on iOS, camera and mic tracks stop when the page is backgrounded, and Document Picture-in-Picture is not available. A Desk-Guardian-style "keeps watching while hidden" cannot work on iPhone (video PiP exists, but page JS is throttled).
- Unverified: iOS Web Speech recognition quality and on-device status; Translator API (Chromium desktop only) is absent on iOS.
- Unverified: whether Safari 27.x added the getUserMedia camera controls (`zoom`, `torch`, `focusMode`). Safari exposes some via `ImageCapture`/`applyConstraints` (implied by the ImageCapture fix in Safari 27), but the exact constraint set was not confirmed.
