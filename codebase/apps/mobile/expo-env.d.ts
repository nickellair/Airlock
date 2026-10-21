/// <reference types="expo/types" />

// Committed on purpose. create-expo-app gitignores this file, but CI runs
// `tsc --noEmit` without ever starting Metro, and without this reference the
// asset-registry `require` used by src/lib/media.generated.ts is undeclared.
