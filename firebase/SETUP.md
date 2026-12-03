# Connecting the GameDay chat (Firebase), step by step

Until you do this, the chat runs as a **demo** (two pretend friends, nothing is saved or shared). It takes about 10 minutes and costs nothing for four people. You need a Google account.

## 1. Create the project
1. Go to https://console.firebase.google.com and sign in.
2. Click **Create a project** (or **Add project**). Name it, for example, `delay-booth-chat`.
3. When asked about Google Analytics, switch it **off**. Click **Create project**, then **Continue**.

## 2. Turn on anonymous sign-in
(Your friends never see a login; this just gives each phone a hidden ID.)
1. In the left menu click **Build**, then **Authentication**, then **Get started**.
2. Under **Sign-in method** click **Anonymous**, switch **Enable** on, click **Save**.

## 3. Create the database (in Europe)
1. In the left menu click **Build**, then **Realtime Database**, then **Create Database**.
2. For the location choose **Belgium (europe-west1)**. Click **Next**.
3. Choose **Start in locked mode** and click **Enable**.

## 4. Paste the rules
1. Still in Realtime Database, open the **Rules** tab.
2. Delete everything in the box. Open the file `firebase/database.rules.json` in this project (on GitHub: https://github.com/emuen/delayedgametracker/blob/beta/firebase/database.rules.json), copy all of it, and paste it in.
3. Click **Publish**.

These rules make sure: you can only write as yourself, names are 2 to 20 letters, messages are at most 300 characters, one message per second per person, nobody can write before the chat opens (20 minutes before kickoff) or later than 1 hour after the game ended, and nobody can read a chat after that hour.

## 5. Get the web config and send it back
1. Click the gear next to **Project Overview**, then **Project settings**.
2. Scroll down to **Your apps** and click the **</>** (Web) icon. Give it any nickname, leave "Firebase Hosting" off, click **Register app**.
3. You will see a block of text starting with `const firebaseConfig = {`. Copy everything between the curly braces (apiKey, authDomain, databaseURL, projectId and so on) and send it to Claude. (It is not a secret: the rules above are what protect the data.)
4. If `databaseURL` is missing in that block, copy it from the top of the Realtime Database page (it looks like `https://delay-booth-chat-default-rtdb.europe-west1.firebasedatabase.app`) and send it too.

Claude then pastes it into the page (one line at the top of `chat.js`, `CHAT_FIREBASE`) and the demo label disappears.

## 6. Optional: restrict the key to your site
In Google Cloud Console, open **APIs & Services > Credentials**, click the "Browser key", and under **Website restrictions** add `https://emuen.github.io/*`.

## How cleaning up works (no paid functions)
The first phone that sees the game is over writes down the end time. An hour later the first phone that opens the chat (or any chat) deletes that game's whole channel. If nobody opens it, the old data just sits unreadable until someone does; it is tiny.
