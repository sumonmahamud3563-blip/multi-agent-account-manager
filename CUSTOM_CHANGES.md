# Customizations on top of `ldjx7/multi-agent-account-manager` (`v0.9.15`)

This fork preserves the upstream **Apache-2.0 License** (`LICENSE`) and adds custom features tailored for multi-account Claude MCP routing, failover, VPN config parsing, and Bengali (`বাংলা`) support:

## Added Features
1. **MCP Automatic Failover & Pool Health (`src-tauri/src/mcp_bridge.rs`)**
   - Added `is_limit_or_quota_error` detecting HTTP `429`, rate limits, quota exhaustion, credit depletion, and Chinese limit messages.
   - Added **`diehao_get_pool_status`** MCP tool returning per-provider healthy / depleted / logged-out counts and the next quota-ordered account.
   - Added **`diehao_ask_provider_with_failover`** MCP tool automatically trying the healthiest authenticated accounts in order when an account hits a rate limit or quota error, returning `failover_attempts` and `failover_used`.
   - Added unit tests for `is_limit_or_quota_error`.

2. **Google Flow & ElevenLabs Presets (`src/main.ts`)**
   - Added **Google Flow** (`https://labs.google/fx/tools/flow`) and **ElevenLabs** (`https://elevenlabs.io/app`) to `CUSTOM_SITE_PRESETS` alongside ChatGPT, Claude, Gemini, DeepSeek, Kimi, and Grok.

3. **Claude Custom Connector / ngrok Hint (`src/main.ts`)**
   - Added quick setup instructions inside Settings → MCP for exposing the Bearer-authenticated MCP endpoint via `ngrok http <port>` and calling the failover tools from Claude.

4. **WireGuard `.conf` → `sing-box` Converter & OpenVPN `.ovpn` Validator (`src/utils/vpnConfig.ts`)**
   - Converts WireGuard `.conf` profiles into valid `sing-box` WireGuard outbound JSON objects (compatible with Diehao's cross-platform `sing-box` proxy pool on Android, iOS, macOS, and Windows).
   - Validates and summarizes OpenVPN `.ovpn` profiles (noting that OpenVPN tunnels run via OpenVPN Connect / system VPN rather than `sing-box`).

5. **Bengali (`বাংলা`) Localization (`src/locales/bn.ts`, `src/i18n.ts`, `src/main.ts`)**
   - Added `bn` as a selectable language with automatic English fallback for untranslated strings.

## Building the Android APK (via GitHub Actions)
This fork includes upstream's full Android CI pipeline (`.github/workflows/release.yml`) with **NDK 28**, **Go 1.25** (`sing-box`), and **Rust** (`aarch64-linux-android`).

1. Open your fork on GitHub → **Actions** → **Build installers**.
2. Click **Run workflow** → choose `android_variant: release` (or `debug`).
3. Download the compiled **Android APK** from the workflow artifacts!
