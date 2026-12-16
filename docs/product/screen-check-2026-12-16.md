# Screen check, 16 December 2026 (unfinished draft)

Done on a separate throwaway copy with demo data and all AI keys blank.

**First pass:** all 33 addresses opened. Every visible, enabled button on 32 of them was pressed once. Command Centre was not pressed: its screenshot timed out. No page crashed.

**Not judged yet:** the second pass (forms, project tabs, Command Centre, top bar drawers, narrow screens).

## Found and fixed

- A $0 or empty project budget was saved as $500, and caps were forced between $50 and $50,000.
- Sending the Director in twice reserved the money twice.
- The Director used an old cost estimate, so two scripts could pass one project's budget.
- Resume and Retry could start a task that was waiting for a budget or rights decision.
- Approving or refusing extra budget changed nothing on the project or the task.
- Tasks of the shared Brain answered "Not found" to every button.
- "Copy Prompt" reported success when the browser had refused the copy.
- The project picker covered the search button at 1440 px. Changed, not yet looked at again.

## Found, not fixed

- A clip can be approved while its project's rights are Red or publication is held.
- Clip decisions are logged under the demo name "Ngozi Nwosu", not the person who decided.
- Approving a campaign item clears its missing-assets warning, even if the assets are still missing.
- The sign-in page has no "forgot password" link.
- Settings says the app uses an in-memory store and has no tested backups. Both are out of date.
- The top bar says "Rights Gate: Enforced" as fixed text when no project is open.

## Demo only

- Video, voice and map providers, publishing, and platform analytics are not connected.
- The sample projects, costs, files and clips are demo data.
- Without an AI key, scripts, clip analysis and Brain extraction use the built-in demo engine.
