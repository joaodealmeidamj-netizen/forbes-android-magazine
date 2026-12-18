
## Phone app (expo/)
- The product is the Expo phone app under `expo/`; there is no web app. Why: the user asked for an Android app.
- Editorial content (stories, rankings) lives in `expo/lib/content.ts` and reader state (saved, read) in `expo/lib/library.ts` on-device. Why: example content only, no backend yet.
- Tabs are defined once in `expo/lib/tabs.ts` and mapped by both `(tabs)/_layout.tsx` (NativeTabs) and `_layout.web.tsx`. Why: Quick view must not drift from the phones.
