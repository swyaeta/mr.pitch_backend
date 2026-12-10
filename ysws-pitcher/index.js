
require("dotenv").config();

const { App } = require("@slack/bolt");
const Database = require("better-sqlite3");
const express = require("express");
const cors = require("cors");
const path = require("path");

// DATABASE
const db = new Database("pitchy.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS submitted_ideas (
    idea_key TEXT PRIMARY KEY,
    submitted_at INTEGER NOT NULL
  )
`);

// Same idea cannot be submitted again within 6 days
const SIX_DAYS = 6 * 24 * 60 * 60 * 1000;

// WEBSITE URL
const WEBSITE_URL = process.env.WEBSITE_URL || "http://localhost:3000";

// SLACK BOT
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true,
});

// WEBSITE SERVER
const server = express();

server.use(cors({
  origin: process.env.WEBSITE_ORIGIN || "*"
}));

server.use(express.json({ limit: "20kb" }));

// SERVE WEBSITE FILES
server.use(express.static(path.join(__dirname, "public")));

// TESTER CHANNEL ONLY
const CHANNELS = [
  "C0B9KCZU13N"
];

// NORMALIZE IDEAS
function normalizeIdea(title, description) {
  return `${title} ${description}`
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// CHECK IF IDEA ALREADY EXISTS
function isDuplicate(title, description) {
  const ideaKey = normalizeIdea(title, description);

  const existing = db.prepare(`
    SELECT submitted_at
    FROM submitted_ideas
    WHERE idea_key = ?
  `).get(ideaKey);

  return existing && Date.now() - existing.submitted_at < SIX_DAYS;
}

// SAVE IDEA AFTER SUCCESSFUL PUBLICATION
function recordIdea(title, description) {
  const ideaKey = normalizeIdea(title, description);

  db.prepare(`
    INSERT OR REPLACE INTO submitted_ideas
    (idea_key, submitted_at)
    VALUES (?, ?)
  `).run(ideaKey, Date.now());
}

// COUNT WORDS
function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

// CHECK OPTIONAL WEBSITE LINKS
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

// WEBSITE BUTTON
function websiteButton() {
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
        url: WEBSITE_URL
      }
    ]
  };
}

// CREATE AND SEND IDEA TO SLACK
async function publishIdea({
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
          text: `*YSWS:* ${ysws}`
        }
      ]
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: idea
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

  // RSVP BUTTON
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

  // ANOTHER IDEA BUTTON
  blocks.push(
    { type: "divider" },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "*Have another idea?*"
      }
    },
    websiteButton()
  );

  // PUBLISH TO TESTER CHANNEL
  for (const channel of CHANNELS) {
    await client.chat.postMessage({
      channel,
      text: `${title} — ${ysws}. ${submittedBy}`,
      blocks
    });
  }
}

// WEBSITE FORM ENDPOINT
server.post("/submit-idea", async (req, res) => {
  try {
    const ysws = req.body.ysws?.trim() || "";
    const title = req.body.hook?.trim() || "";
    const idea = req.body.description?.trim() || "";
    const link = req.body.link?.trim() || "";

    // REQUIRED FIELDS
    if (!ysws || !title || !idea) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields."
      });
    }

    // 100-WORD LIMIT
    if (countWords(idea) > 100) {
      return res.status(400).json({
        success: false,
        message: "Your description must be maximum 100 words."
      });
    }

    // OPTIONAL LINK VALIDATION
    if (!isValidLink(link)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid website URL."
      });
    }

    // CHECK DUPLICATES
    if (isDuplicate(title, idea)) {
      return res.status(409).json({
        success: false,
        message: "This idea has already been submitted within the 6-day limit."
      });
    }

    // PUBLISH TO SLACK FIRST
    await publishIdea({
      ysws,
      title,
      idea,
      link,
      userId: null,
      client: app.client
    });

    // SAVE ONLY AFTER SUCCESSFUL PUBLICATION
    recordIdea(title, idea);

    console.log("Website idea published successfully!");

    return res.status(200).json({
      success: true,
      message: "Your idea has been submitted!"
    });

  } catch (error) {
    console.error("Website submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while submitting your idea."
    });
  }
});

// SLACK WELCOME MESSAGE
app.event("app_mention", async ({ say }) => {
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
      websiteButton()
    ]
  });
});

// START BOTH SERVERS
(async () => {
  try {
    await app.start();

    const PORT = process.env.PORT || 3000;

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Mr.pitch website: http://localhost:${PORT}`);
    });

    console.log("Mr.pitch is active!");

  } catch (error) {
    console.error("Could not start Mr.pitch:", error);
  }
})();
