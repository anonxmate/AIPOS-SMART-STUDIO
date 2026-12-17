# Screen check, 16 December 2026

Checked in a real browser on a separate throwaway copy with demo data, signed in as Owner, with every AI key blank. The Owner's own data was not used.

**Covered:** all 33 addresses, the project tabs, the forms, and the top bar. Every screen was also opened at 360, 768, 1024 and 1280 px wide.

**Not covered:** real AI keys, other browsers than Chromium, real phones, and each screen as every other role. Automated tests cover the role rules on the server.

## Works

These save to the database and show the result.

- Sign-in, two-step codes, invitations, roles and project access.
- Projects: create with any budget including $0, open, pause and resume.
- Scripts: ideas, scripts, scenes, sources, versions and the Director hand-over, using the built-in demo engine.
- Files: upload, new versions and download.
- Clipping: add a source, find clips, approve, refuse and undo.
- Brain: add knowledge, review, approve, refuse and undo.
- Approvals, rights decisions, tasks, campaign items and trailer stages.
- Search palette, notifications, dark mode and the 3D stage.

## Was broken, now fixed

Money and approvals:

- A $0 or empty project budget was saved as $500, and caps were forced between $50 and $50,000.
- Sending the Director in twice reserved the money twice.
- The Director used an old cost estimate, so two scripts could pass one project's budget.
- Approving or refusing extra budget changed nothing. Approval now reserves the amount and raises the cap only by what does not fit. Undo reverses both.
- Resume and Retry could start a task that was waiting for a budget or rights decision.
- A clip could be approved while its project's rights were Red or publication was held.
- Someone who is not the Owner could approve a clip that has an Owner approval waiting, or undo the Owner's approval.
- Trailers ignored a rights hold on their project.
- A rights hold set after approval did not take the approval back. It now does, for clips and trailers.
- A campaign item could be approved and delivered while its required assets were missing.

Screens:

- The 3D stage's control bar sat half outside its frame, so Overview, Production, Clipping and Brain Core could not be pressed.
- Tasks of the shared Brain answered "Not found" to every button.
- "Copy Prompt" reported success when the browser had refused the copy.
- AI buttons marked "Key Unset" could be pressed and always failed.
- The project picker covered the search button.
- Seven screens were wider than the window at phone, tablet or small laptop size.
- After too many wrong sign-in codes the page still said the code was wrong. It now says to wait 15 minutes.
- The top bar always said "Rights Gate: Enforced". It now shows how many projects are on hold.
- Settings described storage and backups as they were months ago.

## Still broken or missing

- There is no "forgot password" link. Only lost two-step codes can be reset, by a command on the server.
- There is no way to attach a campaign item's missing assets, so such an item cannot be approved yet.
- A rights hold covers every clip and trailer of its project. It cannot be limited to one clip.
- The cost list shows four of the eight demo projects, and Director reservations do not appear in it.

## Demo only

- Video, voice, music and map providers, publishing and platform analytics are not connected. No video is made yet.
- Progress bars, worker slots and the 3D stage show demo data. No background workers run.
- The sample projects, costs, files and clips are demo data.
- Without an AI key, scripts, clip analysis and Brain extraction come from the built-in demo engine.

## Owner decision

- May editors approve trailers and campaign items, or only the Owner? Editors can today.
