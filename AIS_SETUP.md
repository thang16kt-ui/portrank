# PortRank: workspace and AIS

The existing Render application and current road provider are retained. No keys are sent to the browser.

## Interface

- Package and route icons open one docked input pane; hovering shows the function name.
- The play icon starts a plan or resumes playback. It does not open a panel.
- Drag the pane edge or result separator; arrow keys also adjust sizes. Dimensions are saved locally. Closing a pane preserves the form.
- Sea: 11 Incoterms. Road: 7. An invalid selected term requires explicit reselection.
- Both map display modes share the same journey geometry and playback state. The 3D button changes the vehicle model presentation on the existing map; it is not a second world-map routing engine.
- Price-basis selector and carriage-booking quiz removed. Explicit included-cost checkboxes avoid duplicate logistics costs. Older saved quotes retain their original valuation basis until edited.
- Cargo value is currently entered in USD, as in the existing calculator. HS suggestions use the existing HS directory, not a trained AI classifier.
- Basic tax scope includes import duty (including specific components if applicable) and import VAT/GST. Other measures are explicitly outside the subtotal and keep the result incomplete. Existing country-specific coverage and source limitations remain.
- C/O preferences are not selected automatically when form or origin is unknown. The certificate catalogue is a filtered suggestion, not a legal eligibility determination.

## AIS sources

`GET /api/ais/config` exposes capabilities only. `GET /api/ais/vessel?id=<MMSI or IMO>` returns an observed position or an explicit waiting/unavailable state.

Without a key, the server uses Fintraffic's public Digitraffic AIS data, which covers Finnish waters. It does not provide global coverage. Source: https://www.digitraffic.fi/en/marine-traffic/

For AISStream coverage, set `AISSTREAM_API_KEY` in the server environment and restart/redeploy. Register the key at https://aisstream.io/ using the account owner. Do not paste the key into chat, put it in a `VITE_` variable, or commit it. See https://aisstream.io/documentation . The server uses one shared, filtered WebSocket, respects subscription update limits, bounds the cache and expires idle watches.

Use a 9-digit MMSI for global tracking. IMO lookup is limited to identities already in the connected registry; a missing match requests the MMSI instead of guessing.

The browser polls only while the sea AIS layer is active. Positions are not advanced by the simulation slider. Last recorded time is always shown, and positions older than 15 minutes are marked old. No-data never generates coordinates. No route or cargo-on-board guarantee is inferred from a vessel identifier.

Only points received since tracking began are retained in server memory (up to 24 hours / 500 points per vessel, with bounded vessel count). Receiver gaps and implausible jumps are not connected. Restarting the server clears this temporary history; there is no purchased historical or satellite feed.

The interface shows the simulation clock separately and warns when it differs from AIS time. Automatic delay estimates against a confirmed vessel voyage are not implemented in this version; planned ETA remains the route model's estimate.

## Verification

`npm test` and `npm run build`. Local preview may use a separate ignored `.env.local` with `ROAD_ROUTING_PROVIDER=osrm-demo`; this does not change the production TomTom configuration.
