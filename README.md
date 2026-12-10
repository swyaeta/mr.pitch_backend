# Mr.pitch

A little Slack bot that makes sharing YSWS ideas easier!

Instead of having everyone drop their ideas directly into Slack channels, Mr.pitch gives people a simple form to fill out and sends their submissions to the right places.

## What it does

- Mention `@Mr.pitch` to get started.
- Click **Press me** to open the submission form.
- Add your YSWS name, hook line, description, and an optional RSVP or website link.
- Submit your idea, and Mr.pitch posts it to the configured channels.
- Each post includes the person who submitted it and an RSVP button if a link was provided.
- Every post also has another **Press Me** button, so people can pitch their next idea without having to mention the bot again.

## A few rules

- Descriptions can be up to 150 words.
- The YSWS name, hook line, and description are required.
- The RSVP or website link is optional.
- The same idea can't be submitted again within 6 days, even by a different person.
- Different ideas from the same person are completely fine!

The duplicate check compares the hook line and description after making the text lowercase and removing extra spaces. It doesn't detect ideas that are written differently but mean the same thing.

## Where ideas go

Mr.pitch currently sends submissions to:

- `#ysws-drafts`
- `#mrpitch-tester`

These channels are configured in `index.js`. Adding Mr.pitch to another Slack channel won't automatically make it post there.

## Built with

- Node.js
- Slack Bolt
- SQLite (`better-sqlite3`)
- dotenv

## Running it locally

1. Clone or download this project.
2. Install the dependencies:
   npm install



3. Create a `.env` file and add your Slack credentials:
   SLACK_BOT_TOKEN=your_bot_token
   SLACK_APP_TOKEN=your_app_token


4. Start the bot:
   node index.js

If everything is set up correctly, the terminal should show:

`Mr.pitch is active!!!`

The bot needs to keep running for it to respond. If the terminal process stops or the computer shuts down, Mr.pitch goes offline.

## A little note

Submissions are stored in a local SQLite database called `pitchy.db`, so the 6-day duplicate limit stays in place even after restarting the bot. Keep that database file if you want to preserve the submission history.
