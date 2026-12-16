
require("dotenv").config();

const { App } = require("@slack/bolt");
const Database = require("better-sqlite3");
const express = require("express");
const cors = require("cors");

// dataabase 
const db = new Database("pitchy.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS submitted_ideas (
    idea_key TEXT PRIMARY KEY,
    submitted_at INTEGER NOT NULL
  )
`);

// same idea cannot be submitted again within 6 days
const SIX_DAYS = 6 * 24 * 60 * 60 * 1000;


// default is now my GitHub Pages website
const WEBSITE_URL =
  process.env.WEBSITE_URL || "https://swyaeta.github.io/ysws-pitch-web/";

// slack bot 
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true,
});

// website server
const server = express();

// CHANGED: default allowed website is now your GitHub Pages (no path at the end)
server.use(cors({
  origin: process.env.WEBSITE_ORIGIN || "https://swyaeta.github.io"
}));

server.use(express.json({ limit: "20kb" }));

// open https://YOURNAME.hackclub.app/health to check the bot is alive
server.get("/health", (req, res) => {
  res.send("Mr.pitch is running!");
});

// allowed channels where Mr.pitch can receive ideas
const ALLOWED_CHANNELS = [
  "C0CQTHV9K8A",
  "C0B9KCZU13N",
  "COCT49645UL"
];

// stops people from pinging @channel / @here through the form
function escapeSlack(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// normalizing ideas
function normalizeIdea(title, description) {
  return `${title} ${description}`
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// check if idea already exists
function isDuplicate(title, description) {
  const ideaKey = normalizeIdea(title, description);

  const existing = db.prepare(`
    SELECT submitted_at
    FROM submitted_ideas
    WHERE idea_key = ?
  `).get(ideaKey);

  return existing && Date.now() - existing.submitted_at < SIX_DAYS;
}

// save the idea after publication
function recordIdea(title, description) {
  const ideaKey = normalizeIdea(title, description);

  db.prepare(`
    INSERT OR REPLACE INTO submitted_ideas
    (idea_key, submitted_at)
    VALUES (?, ?)
  `).run(ideaKey, Date.now());
}

// it counts the word
function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

// this checks for optional web links
function isValidLink(link) {
  if (!link) return true;

  try {
    const parsedLink = new URL(link);

    return (
      parsedLink.protocol === "https:" ||
      parsedLink.protocol === "http:"
    );
  } catch {
    return false;
  }
}

// the website button
function websiteButton(channelId) {
  const websiteLink = new URL(WEBSITE_URL);

  websiteLink.searchParams.set("channel", channelId);

  return {
    type: "actions",
    elements: [
      {
        type: "button",
        text: {
          type: "plain_text",
          text: "Pitch your idea"
        },
        style: "primary",
        url: websiteLink.toString()
      }
    ]
  };
}

// creating and sending idea to slack
async function publishIdea({
  channelId,
  ysws,
  title,
  idea,
  link,
  userId,
  client
}) {
  const submittedBy = userId
    ? `Submitted by <@${userId}>`
    : "Submitted through Mr.pitch's website";

  // safe versions of the text for Slack
  const safeYsws = escapeSlack(ysws);
  const safeIdea = escapeSlack(idea);
  const safeTitle = escapeSlack(title);

  const blocks = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: title
      }
    },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `*YSWS:* ${safeYsws}`
        }
      ]
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: safeIdea
      }
    },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: submittedBy
        }
      ]
    }
  ];

  // shows the RSVP/website link
  if (link) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          text: {
            type: "plain_text",
            text: "RSVP"
          },
          url: link
        }
      ]
    });
  }

  // a button for new idea
  blocks.push(
    { type: "divider" },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "*Have another idea?*"
      }
    },
    websiteButton(channelId)
  );

  // publish only to the original channel
  await client.chat.postMessage({
    channel: channelId,
    text: `${safeTitle} — ${safeYsws}. ${submittedBy}`,
    blocks
  });
}

// make the website come from endpoint
server.post("/submit-idea", async (req, res) => {
  try {
    const channelId = req.body.channel?.trim() || "";
    const ysws = req.body.ysws?.trim() || "";
    const title = req.body.hook?.trim() || "";
    const idea = req.body.description?.trim() || "";
    const link = req.body.link?.trim() || "";

    // says to fill all the fields
    if (!channelId || !ysws || !title || !idea) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields."
      });
    }

    // only allows the two approved Slack channels
    if (!ALLOWED_CHANNELS.includes(channelId)) {
      return res.status(403).json({
        success: false,
        message: "This Slack channel is not allowed."
      });
    }

    // there slack rejects if the hook line is more than 100 characters
    if (title.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Your hook line must be 100 characters or fewer."
      });
    }

    // for info of YSWS
    if (ysws.length > 100 || idea.length > 1500) {
      return res.status(400).json({
        success: false,
        message: "Your YSWS name or description is too long."
      });
    }

    // this limits the word to only 100
    if (countWords(idea) > 100) {
      return res.status(400).json({
        success: false,
        message: "Your description must be maximum 100 words."
      });
    }

    // it checks if the link is valid
    if (!isValidLink(link)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid website URL."
      });
    }

    // this checks for the similar ideas within 6 days
    if (isDuplicate(title, idea)) {
      return res.status(409).json({
        success: false,
        message: "This idea has already been submitted within the 6-day limit."
      });
    }

    // check that Mr.pitch is a member of the original channel
    const channelInfo = await app.client.conversations.info({
      channel: channelId
    });

    if (!channelInfo.channel?.is_member) {
      return res.status(403).json({
        success: false,
        message: "Mr.pitch must be invited to this Slack channel first."
      });
    }

    // this publishes to slack first
    await publishIdea({
      channelId,
      ysws,
      title,
      idea,
      link,
      userId: null,
      client: app.client
    });

    // this saves only after successful publication
    recordIdea(title, idea);

    console.log(`Website idea published successfully in ${channelId}!`);

    return res.status(200).json({
      success: true,
      message: "Your idea has been submitted!"
    });

  } catch (error) {
    console.error("Website submission error:", error);

    return res.status(500).json({
      success: false,
      message: error.data?.error === "not_in_channel"
        ? "Mr.pitch is not a member of this Slack channel."
        : "Something went wrong while submitting your idea."
    });
  }
});

// the welcome mssg the bot gives
app.event("app_mention", async ({ event, say }) => {
  await say({
    text: "Have an idea? Pitch it to Mr.pitch!",
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*Do you have an idea?*\nClick below to pitch it on Mr.pitch's website!"
        }
      },
      websiteButton(event.channel)
    ]
  });
});

// starting in the server
(async () => {
  try {
    await app.start();

    const PORT = process.env.PORT || 3000;

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Mr.pitch website server running on port ${PORT}`);
    });

    console.log("Mr.pitch is active!");

  } catch (error) {
    console.error("Could not start Mr.pitch:", error);
  }
})();
