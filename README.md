# Facewall

Facewall turns a lobby TV or office screen into a scrolling team photo wall. It brings one teammate at a time to the center so visitors can match a face to a name and role.

![Facewall showing Lio Vale, Principal Engineer, on a card over five rows of avatars](docs/preview.png)

*The featured card stays up for five seconds by default. Both screenshots use fictional profiles and original illustrated avatars.*

## Run locally

Use Node.js 22.12+ on the 22.x line, or Node.js 24 or later, with npm.

```bash
git clone https://github.com/shellraiser/facewall.git
cd facewall
npm ci
npm run dev -- --host 127.0.0.1
```

Open the URL Vite prints, usually `http://127.0.0.1:5173/facewall/`. A fresh checkout loads 50 demo profiles from randomuser.me. This needs internet access and shows public photos. You can try the wall without a Slack account.

### Try a team introduction

1. Click a photo. A ring follows the tile before the card opens.
2. Press **Space** while the card is up. The card stays in place while the rows keep moving.
3. Press **Space** again to resume the cycle. Choose **Full Screen** to hide the navigation bar.

![Five rows of scrolling avatars with a purple ring around Lio’s tile in the middle row](docs/wall.png)

*The highlighted tile opens into the card shown above.*

## Choose a profile source

Open **Settings → Profile Data Source**. Changes are saved in this browser. Use **Save & Reload** to return to the wall. If the source fails, open `/facewall/settings` directly.

### Demo (randomuser.me)

Choose 10 to 1,000 profiles. Facewall assigns sample roles to the photos and names it receives.

### Custom JSON URL

For a local example, save this as `public/team.json` in the checkout.

```json
{
  "users": [
    { "firstName": "Lio", "lastName": "Vale", "role": "Principal Engineer" },
    { "firstName": "Mira", "lastName": "Brook", "role": "Designer" }
  ]
}
```

Choose **Custom JSON URL**, enter `/facewall/team.json` and click **Test**. You should see **2 users found**. After **Save & Reload**, the wall shows **LV** and **MB**. These entries have no email, so they show initials and skip the featured card.

For photos, add an `email` field to each entry. Facewall requests a Gravatar using a hash of that address. A failed image load falls back to initials. If you host JSON on another origin, allow the wall to read it with CORS.

Keep real directories and secrets out of `public/`. Vite copies those files into the production build. Remove the example before publishing.

### Slack Workspace

1. Create a Slack app. Add the `users:read` bot scope under **OAuth & Permissions** and install it in your workspace.
2. Set `SLACK_TOKEN` to the bot token in the project’s Git-ignored `.env.local`. Keep the token out of all `VITE_` variables.
3. Restart the dev server, select **Slack Workspace**, then use **Test Slack connection** and **Save & Reload**.

The dev server adds the token to requests for `/api/slack/users.list`. Keep the server private because clients can read the returned profiles. A static build needs a separate backend for this route. See [.env.example](.env.example).

Facewall skips bots, deactivated accounts and members without a custom photo.

## Display controls

| Goal | Control |
|---|---|
| Feature someone | Click a photo with an allowed role, or wait for the automatic cycle. |
| Hold a card | Press **Space** to pause or resume. |
| Show the time and date | Turn on **Show clock** in Settings. |
| Hide navigation on a TV | Turn on **Kiosk mode**. Open `/facewall/settings` to turn it off. |

## Settings

### Display

| Setting | Description | Default |
|---|---|---|
| Featured card duration | How long the featured card stays visible | 5s |
| Scroll speed | How fast the rows scroll (px/sec) | 8 |
| Number of rows | Auto-calculate or force a specific count (1–50) | Auto |
| Tile gap | Spacing between tiles in pixels | 0px |
| Pause between features | Gap between one cycle ending and the next beginning | 0.7s |

### Card Style

| Setting | Description | Default |
|---|---|---|
| Card size | Width and height of the featured card (150–500px) | 300px |
| Photo shape | Rounded rectangle or circular crop | Rounded |
| Show role/title | Display the person's role beneath their name | On |

### Animation

| Setting | Description | Default |
|---|---|---|
| Lift speed | How fast the card flies from the wall to the center | 0.8s |
| Dismiss speed | How fast the card flies back to its tile | 1.2s |

### Appearance

| Setting | Description | Default |
|---|---|---|
| Show clock | Display time and date at the bottom of the wall | Off |
| Kiosk mode | Hide the nav bar without going full screen | Off |

### Theme

| Setting | Description | Default |
|---|---|---|
| Highlight color | Color of the glow ring and card outline | Purple (`#a855f7`) |
| Nav bar color | Background color of the navigation bar | Dark navy (`#0f172a`) |
| Background color | Color of the wall background | Dark blue (`#1a2535`) |

### Filtering

Enter role names (one per line) to exclude employees with those roles from ever being featured. Matching is case-insensitive. Excluded employees still appear in the scrolling wall — they just won't be selected for the spotlight.

## Build and check

```bash
npm run lint -- --max-warnings=0
npm test
npm run build
npm run preview -- --host 127.0.0.1
```

Open the preview URL Vite prints. Serve the contents of `dist/` under `/facewall/`. Route unknown paths under that prefix to `/facewall/index.html` so a direct visit to `/facewall/settings` works. To change the prefix, edit `base` in [vite.config.ts](vite.config.ts) and rebuild.

## About

Built with React 19, TypeScript and Vite. Inspired by [HubSpot Facewall](https://github.com/HubSpot/facewall).
