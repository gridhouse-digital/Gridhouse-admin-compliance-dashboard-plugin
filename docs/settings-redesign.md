# Settings screen: design boards "WP admin settings" (S10)

Requested: "update the settings page using the new design in the design system" (design-system artifact, page "WP admin settings": `WP-Settings-*.dc.html`). It ships behind the existing redesign switch (`ghca_acd_ui_redesign`). With the switch off, the plugin's admin pages and the previous settings console are unchanged.

## What is built

The work is in `includes/class-redesign-settings.php`, `assets/settings-redesign.css` and `assets/settings-redesign.js`.

- **One shell for every plugin admin page:**
  - pages: Settings, Agency Profile, Permissions, Messaging, Audit Mapping, Jotform, Training Catalog, External Training Review, OLTL Readiness, and the new Training year page;
  - eyebrow "Gridhouse Compliance · GHCA ACD", the title "Settings", and the agency line;
  - the board's grouped section list (Compliance rules, Agency, Messaging, Integrations, System), with the current section marked as on the boards;
  - a "Section" picker instead of the list below 1024 px;
  - design-system cards, fields, buttons and alerts, in the agency's redesign theme;
  - the WordPress chrome around it is untouched.
- **The main Settings page shows one section at a time** (`?section=`): Training rules, Course validity & packets (lifespans and the agency-selected packet courses), Branding, Employment types & roles, and Performance. The other blocks stay in the same form, so one Save still saves the page's settings together, exactly as before.
- **Unsaved-changes bar** (board "State · unsaved changes"): it appears on the first edit with "Unsaved changes in {section}", Discard (reload without saving) and Save changes (submits the existing form).
- **Save result** (board "State · save failed"): "Settings saved", or "Settings not saved" with each reason the settings sanitisers report. For example, an invalid annual cycle is refused and the stored policy is kept.
- **Unchanged:** every form, field name, nonce, capability check, sanitiser and save handler. Each section is visible only to users who can open its page (menu capability; the messaging roles for Messaging). Without JavaScript the page content stays where WordPress prints it, still inside the styled admin.

## 2.0.0-rc.4: layout fix (presentation only)

Fixes the redesigned Settings screens of rc.3 (`f5d1cc8`). Behaviour, option names, sanitisers, capabilities, nonces, form targets and saved values are unchanged; `ghca_acd_training_year_rules` stays off; no PDF code is touched; each `options.php` / `admin-post.php` form stays separate.

- **Root causes fixed:**
  - the overview reset in `gh-redesign.css` stripped WordPress form markup: the page now sits in a `.gh-legacy` box the reset skips, and `settings-redesign.css` styles fields (including `input[type=color]`) itself;
  - the packet pickers lost their styling: the picker styles now live in `settings-redesign.css`;
  - `brand_style()` was not applied: the settings `.gh-app` now carries the agency colours;
  - the shell printed on `in_admin_header` with no ready gate: it now prints inside `#wpbody-content` (`all_admin_notices`), the page is hidden until the shell is `.is-ready`, a `<noscript>` rule and an on-load fallback show the plain page, and the Dashboard URL line shows only under System → Appearance.
- **Sections:** Agency (Branding, Agency profile, Employment types & roles, Permissions); Compliance rules (Training rules, Course validity & packets, Audit mapping, OLTL training); Messaging (Email, SMS & templates); Integrations (Jotform & evidence, External training catalog, External training review); System (Appearance, Performance, and a collapsed Advanced group with Training year (2.0)).
- **Layout:** one card per field group; a two-column label/field grid that stacks below 782 px; help text under every field; 32 / 24 / 16 / 8 px spacing; inputs at most 480 px; the unsaved-changes bar sticks below the WordPress toolbar (`--wp-admin--admin-bar--height`, or the top of the screen below 600 px).
- **Packet course picker:** a two-column scroll box per packet type with a filter, "Select shown" and "Clear all". The save handler keeps the previous selection when more than 30 courses are posted for one type, so "Select shown" stops at 30 and says so in a visible message; ticking more than 30 by hand shows a warning that the save will keep the previous selection. The filter and buttons have no `name`, so nothing they add is posted; the posted names, the hidden empty value, the `[complete]` flag and the course IDs are as printed.
- **Branding preview chips** take their ink from `GHCA_ACD_Redesign::text_on()` (now public) and update live.
- **Menu:** with the redesign on, the Compliance submenu shows one "Settings" entry. The other settings entries are hidden with CSS (`:has()`), not removed, so their URLs, page hooks and capability checks are unchanged; `submenu_file` keeps "Settings" highlighted on each of them.

### rc.4 verification (local Prolific Homecare copy, Laragon, 2026-11-14)

- Static: every `name=`, `settings_fields()`, `wp_nonce_field()`, form `action`, hidden value and `checked()` in `class-settings.php`, `class-packet-course-selection.php` and `class-agency-training.php` is identical to rc.3.
- PHP suites: 80 of 82 pass on an LF checkout of rc.3 and of rc.4 alike. `test-custom-options.php` passes (49 checks) on LF and fails only on a CRLF Windows checkout, the same for rc.3. The 2 that fail in both (`test-audit-pdf-job-cleanup.php`, `test-certificate-download.php`) need the private PDF directory and broker and are outside this change.
- Every settings page opened by URL: status 200, shell mounted, Compliance menu open with "Settings" current, and the shell's own nav marking that page.
- Round-trips: the 11 settings save forms (Settings, packet selection, Agency profile, Permissions, Audit mapping, OLTL, email, SMS, a message template, Jotform, role map) were saved unchanged in the browser, each accepted with its nonce. Options this 1.7.3-beta.3 copy had never stored were written with their defaults on the first save; after that, saving again changed no stored option except `odp_reviewed_at`, which the audit-mapping sanitiser stamps on every save. With training-year rules off, `ghca_acd_new_hire_anchor` kept `hire_or_first_service`; the Enable form was not submitted and `ghca_acd_training_year_rules` was never written.
- Course lifespans: their rows have no `name`; the form's own script writes the named fields on submit (as in rc.3). A real browser save kept all three stored lifespans. A test that posts the form without running page scripts sends none, and the save then clears them; that is rc.3 behaviour and not changed here.
- Packet picker: filtering and "Select shown" picked 13 courses; the save stored exactly those 13 IDs, with the hidden empty values and `[complete]=1` posted as printed. The 30 cap was checked on a temporary 40-row picker (unnamed rows, not saved): "Select shown" stops at 30 with the message, 31 ticked by hand shows the warning, the warning clears once 30 or fewer are ticked, and the "stopped at 30" note clears when a course is unticked or "Clear all" is used.
- Not covered: the send-test, consent, catalog, review-action and dry-run forms (they act rather than save), and staging.

## Not built yet (differences from the boards)

These need new controls or data, not just presentation. They are listed here, not approximated:

- **Segmented controls and switches:** the boards' segmented "Cycle starts on" and on/off switches are still the existing select and checkboxes, styled.
- **Branding:** the board's proposed new inputs (surface tint, dark-background logo, heading font) and the live preview with contrast checks.
- **Permissions:** the staff × permission matrix; the existing user-ID lists remain.
- **Messaging:** the separate Email, SMS (Twilio) and Message templates sections; they remain one Messaging page.
- **Other boards:** the Audit mapping, Jotform, Catalog, OLTL and Agency profile boards' own layouts. Those pages are inside the shell with design-system styling, but keep their current structure.
- **Plugin logo:** the logo sent in chat arrived as an inline image only, not as a file in this environment, so it is not in the shell yet.

## Tests

`tests/browser-settings-redesign.cjs`: 15 checks, disposable WordPress site, Chromium, 1440 / 834 / 390 px.
- The shell, groups, current section, card styling and no sideways scrolling.
- The Training rules section only, with its Save.
- Each main-page section shows only its own blocks.
- Permissions, Audit mapping, Agency profile and Training year open inside the shell.
- The section picker at 390 px.
- The unsaved-changes bar; a real save ("Settings saved", value stored, same section shown); a rejected save ("Settings not saved" with the reason, stored policy unchanged); Discard.
- With the switch off: the previous console, no shell and no stylesheet.
- Every setting it changes is restored.
