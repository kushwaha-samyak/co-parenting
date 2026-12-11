# Explicit local connection mode — 11 December 2026

The local launcher selects loopback and EXPO_PUBLIC_AUTH_MODE=off explicitly. A single resolver owns URL selection and whether authentication is required. Off rejects remote addresses, including misleading local-host prefixes and user-info URLs. Auto/on retain the authenticated integration requirement for remote targets. Hosted sign-in is a separate increment; the published application remains a synthetic local prototype.

TDD first failed on the absent resolver, then its twelve cases passed: local iOS/Android defaults, supported emulator hosts, modes, remote-off rejection and insecure/invalid targets. The local release mobile checks passed lint, typecheck and 51 tests in 15 suites. Calendar release Go checks were unchanged; Go remains 1.27.5.

The combined working tree's sign-in gate consumes the resolver. Its 61 mobile tests in 18 suites passed along with the full Go/contract/Doctor checks. Native testing on the original iPhone 17 Pro Max passed four messaging, three document and four calendar flows with strict real-API readback. The installed binary was rebuilt after regenerating native iOS, resolving ExpoDocumentPicker and a stale Node path. These native observations establish local operation; unfinished hosted changes are intentionally excluded from this local configuration commit. Full evidence remains in the local verification logs and calendar acceptance record.

Keep local .env.local consistent when running multiple Expo CLI commands: they can regenerate the same virtual environment. Fully reload after a mode change. Generated native files, environment backups and caches remain ignored. Test fixtures used owned temporary stores; the original fourteen development messages remain intact.
