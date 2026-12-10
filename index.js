
require("dotenv").config();

const { App } = require("@slack/bolt");
const Database = require("better-sqlite3");

// this saves submitted ideas so the bot remembers them after restarting
const db = new Database("pitchy.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS submitted_ideas (
    idea_key TEXT PRIMARY KEY,
    submitted_at INTEGER NOT NULL
  )
`);

// to make the idea not pitchable within 6 days
const SIX_DAYS = 6 * 24 * 60 * 60 * 1000;

// this connects the bot to Slack using the tokens from .env
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true,
});

// The working ideas will come there
const CHANNELS = [
  "C0CQTHV9K8A",
  "C0B9KCZU13N"
];

// this makes the text easier to compare by ignoring capitals and extra spaces
function normalizeIdea(title, description) {
  return `${title} ${description}`
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// THis checks whethr the idea has been submitted or not
const saveIdeaIfNew = db.transaction((title, description) => {
  const ideaKey = normalizeIdea(title, description);
  const now = Date.now();

  const existing = db.prepare(`
    SELECT submitted_at
    FROM submitted_ideas
    WHERE idea_key = ?
  `).get(ideaKey);

  // STops the idea from submission if its in 6-day limit
  if (existing && now - existing.submitted_at < SIX_DAYS) {
    return false;
  }

  // Otherwise, save it with the current time
  db.prepare(`
    INSERT OR REPLACE INTO submitted_ideas
    (idea_key, submitted_at)
    VALUES (?, ?)
  `).run(ideaKey, now);

  return true;
});

// Sends a welcome mssg when somone pings him
app.event("app_mention", async ({ say }) => {
  await say({
    text: "Do you have an awesome idea? Pitch it to Mr.pitch!",
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*Do you have an idea?*\nPitch it using the button below!"
        }
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: {
              type: "plain_text",
              text: "Press me"
            },
            style: "primary",
            action_id: "open_submission_form"
          }
        ]
      }
    ]
  });
});

// Open the idea submission form when someone clicks the button
app.action("open_submission_form", async ({ ack, body, client }) => {
  await ack();

  await client.views.open({
    trigger_id: body.trigger_id,
    view: {
      type: "modal",
      callback_id: "submission_modal",
      title: {
        type: "plain_text",
        text: "Pitch your idea"
      },
      submit: {
        type: "plain_text",
        text: "Submit"
      },
      close: {
        type: "plain_text",
        text: "Cancel"
      },
      blocks: [
        {
          type: "input",
          block_id: "ysws_block",
          label: {
            type: "plain_text",
            text: "YSWS name"
          },
          element: {
            type: "plain_text_input",
            action_id: "ysws_name",
            placeholder: {
              type: "plain_text",
              text: "Which YSWS is this for?"
            }
          }
        },
        {
          type: "input",
          block_id: "title_block",
          label: {
            type: "plain_text",
            text: "Hook line"
          },
          element: {
            type: "plain_text_input",
            action_id: "idea_title",
            placeholder: {
              type: "plain_text",
              text: "Give your idea a name"
            }
          }
        },
        {
          type: "input",
          block_id: "idea_block",
          label: {
            type: "plain_text",
            text: "Main description (150 words max)"
          },
          element: {
            type: "plain_text_input",
            action_id: "idea_text",
            multiline: true,
            placeholder: {
              type: "plain_text",
              text: "Explain your idea in your own words..."
            }
          }
        },
        {
          type: "input",
          block_id: "link_block",
          optional: true,
          label: {
            type: "plain_text",
            text: "RSVP link or website link"
          },
          element: {
            type: "plain_text_input",
            action_id: "rsvp_link",
            placeholder: {
              type: "plain_text",
              text: "Leave blank if you don't have one"
            }
          }
        }
      ]
    }
  });
});

// Check the form and publish the idea when someone submits it
app.view("submission_modal", async ({ ack, body, view, client }) => {
  const values = view.state.values;

  // this gets everything of thw form that the person adds
  const ysws = values.ysws_block.ysws_name.value?.trim() || "";
  const title = values.title_block.idea_title.value?.trim() || "";
  const idea = values.idea_block.idea_text.value?.trim() || "";
  const link = values.link_block?.rsvp_link?.value?.trim() || "";

  // This counts the word limit and other errors
  const wordCount = idea.split(/\s+/).filter(Boolean).length;
  const errors = {};

  if (!ysws) {
    errors.ysws_block = "Please enter the YSWS name.";
  }

  if (!title) {
    errors.title_block = "Please enter an idea title.";
  }

  if (!idea) {
    errors.idea_block = "Please describe your idea.";
  } else if (wordCount > 150) {
    errors.idea_block = "Your description must be 150 words or fewer.";
  }

  // This makes sure that the link is a valid one
  if (link) {
    try {
      const parsedLink = new URL(link);

      if (
        parsedLink.protocol !== "https:" &&
        parsedLink.protocol !== "http:"
      ) {
        throw new Error("Invalid URL");
      }
    } catch {
      errors.link_block = "Please enter a valid website URL.";
    }
  }

  // Its shows the errors instead of submitting it
  if (Object.keys(errors).length > 0) {
    await ack({
      response_action: "errors",
      errors
    });
    return;
  }

  // its checks if the same idea was already pitched within 6 days
  const saved = saveIdeaIfNew(title, idea);

  if (!saved) {
    await ack({
      response_action: "errors",
      errors: {
        title_block: "This idea has already been pitched within the 6 day limit. Try a different idea!"
      }
    });
    return;
  }

  const userId = body.user.id;

  // The mssg that will appear in the channel
  const blocks = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `# ${title}`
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
          text: `Submitted by <@${userId}>`
        }
      ]
    }
  ];

  // Only shows the RSVP button if link is gievn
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

  // Add the button for submitting another idea
  blocks.push(
    {
      type: "divider"
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "*Have a new idea?*\nWant to pitch an idea?"
      }
    },
    {
      type: "actions",
      elements: [
        {
          type: "button",
          text: {
            type: "plain_text",
            text: "Press Me"
          },
          style: "primary",
          action_id: "open_submission_form"
        }
      ]
    }
  );

  await ack();

  // ideas the idea to the channels
  try {
    for (const channel of CHANNELS) {
      await client.chat.postMessage({
        channel,
        text: `${title} — ${ysws}. Submitted by <@${userId}>`,
        blocks
      });
    }

    console.log("Idea published!");
  } catch (error) {
    console.error("Something went wrong while publishing:", error);
  }
});

// Shows that Mr.pitch is on
(async () => {
  await app.start();
  console.log("Mr.pitch is active!!!");
})();
