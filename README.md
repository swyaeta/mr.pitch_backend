# Mr.pitch

(if u wanna review/text the bot :(https://hackclub.enterprise.slack.com/archives/C0CQTHV9K8A) join there and test it
#### A little Slack bot that makes sharing YSWS ideas easier!

#### I came up with Mr.pitch after noticing that people in YSWS draft channels weren't really following the submission guidelines. Ideas were getting posted in different formats, some details were missing, and it was becoming harder to keep everything organized. So I decided to build something that could make the whole process easier and a little more structured.

#### Instead of having everyone drop their ideas directly into Slack channels, Mr.pitch gives people a full website is connected with the backend to fill out and sends their submissions to the right channels.
(https://swyaeta.github.io/mr.pitch_frontend/)
#### Building Mr.pitch involved a LOT of trial and error. I watched probably 100 YouTube tutorials, used AI for help, and spent hours debugging, setting up the server, and connecting everything. Hackatime mainly tracks coding in the editor, so all the terminal work, configuration, and deployment aren't reflected in my recorded hours. I learned a lot along the way!

#### The frontend is hosted on GitHub Pages, and the backend runs on Hack Club Nest. The website communicates with the backend through an Express API running on port 3000.

#### I'm currently using Cloudflare Tunnel to connect the website to the backend. There's also a /health endpoint to check if the backend is responding.
## Process:
<img width="1268" height="381" alt="Screenshot (2152)" src="https://github.com/user-attachments/assets/3fc1b227-f530-4630-b156-e4bc1e0fb252" />

<img width="1920" height="1080" alt="Screenshot (2153)" src="https://github.com/user-attachments/assets/af33011d-5d0a-4af5-b50a-c7724b6808b9" />


<img width="1920" height="1080" alt="Screenshot (2154)" src="https://github.com/user-attachments/assets/28f3e6da-d3a7-4c99-9cb8-6b9d2b2fbe4b" />

<img width="1127" height="538" alt="Screenshot (2156)" src="https://github.com/user-attachments/assets/0fe7f9b6-9517-4024-bc3d-0a4555b15513" />

### It's not a offical bot but a demo/idea, for the Hack Club developers 

### Wanna check the website:https://swyaeta.github.io/mr.pitch_frontend/  ( this won't work, you have to join the channel)
## To run locally,
First, clone or download the project and install the dependencies:

npm install

Create a .env file and add your Slack credentials:

SLACK_BOT_TOKEN=your_bot_token
SLACK_APP_TOKEN=your_app_token

Then start the bot:

node index.js

If everything is set up correctly, the terminal should show:
Mr.pitch is active!!!
