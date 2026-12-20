# Virtual lamp lighting (live)

The host shares their screen in Zoom or Meet. Guests open a link on their own phone or laptop, with no sign-in.

- **VIP wicks:** the host calls a VIP. A lit genie lamp appears on their phone. They drag it up to the glowing wick, and it catches fire when the lamp's spout touches it. Everyone watching the shared screen sees the lamp move live. **Light it for me** carries the lamp automatically for anyone who finds dragging hard.
- **Last wick, everyone together:** the host opens it to all guests. Every guest drags their own lamp to the last wick, and their flame joins the sparks circling it. The host presses **Light together · 3-2-1**, all the sparks rush in, and the finale plays: petals fall and the title is revealed.
- **The auditorium:** the lamp stands at the front of a stage, with VIPs seated in white chairs behind it and audience seats in front. When the host calls someone, their figure gets up, walks to the lamp holding a lit taper, and the camera moves in. When they light it, the figure touches the taper to the wick, bows, and walks back to sit. At the end the camera pulls back over the whole hall and the audience lights up. The title shows on the stage banner; the host taps it to edit.
- **The lamp** is a brass kuthuvilakku with a peacock on top, decorated with jasmine and roses. After each turn it rotates so the next wick faces the front. Each flame catches right on its wick; names are not shown once lit. Click the title on the stage to edit it.
- **Music:** in the host panel, upload your own song file (up to 25 MB) or use the built-in tanpura drone with temple bells. It plays in sync on every guest's phone and laptop, not just the host's. Phones need one tap before they can play sound, so guests who haven't tapped see a "Tap to hear the music" button. "Softer while I talk" and "Auto-lower when I speak" (uses the host laptop's microphone; wear headphones) lower the music for everyone. Restarting the server forgets the uploaded song, so upload it again after a restart.

## Run it on your computer

Needs Node.js 18 or newer. There is nothing to install.

```bash
HOST_KEY=choose-a-secret node server.js
```

- Open http://localhost:3000/ and tap **I'm the host**, then enter `choose-a-secret` as the PIN.

Phones can't reach "localhost", so for a real meeting, put it online (below).

## Put it online for free (Render)

1. Put these files (`server.js`, `index.html`, `package.json`) in a GitHub repository.
2. On render.com: **New → Web Service**, then pick the repository.
   - Build command: *(leave empty)*
   - Start command: `node server.js`
   - Instance type: Free
   - Environment variable: `HOST_KEY` = a secret only you know
3. Render gives you an address like `https://lamp-xyz.onrender.com`.
   - Everyone, host included, opens `https://lamp-xyz.onrender.com/`
   - The host taps **I'm the host** (or the **Host** button at the top) and enters the PIN, which is your `HOST_KEY`. That browser remembers it, so next time the controls are simply there. Use **Sign out as host** on a shared computer.
   - After 5 wrong PIN tries, that connection is locked out for 10 minutes.

Free Render services go to sleep when unused. Open the host link about 5 minutes before the event to wake it up. Don't restart the service during the event: the ceremony's progress is kept in memory.

Railway or Fly.io work the same way: any host that runs `node server.js` and sets `PORT` will do.

## On the day

1. Open the link, tap **I'm the host** (first time only), and set the title, number of wicks, and "Last wick lit by everyone together".
2. Share your screen in the meeting and click **Show join code**: everyone scans the QR code or types the link. Paste the link in the meeting chat too.
3. Guests type their name and appear in your panel. **Hide panel** before you start, so the screen share is clean. Show it again whenever you need to call someone.
4. Call each VIP in turn. For a VIP who isn't on their phone, add their name under "Not on their phone?" and drag the lamp on your own screen for them.
5. Click **Open last wick to everyone**. Watch the count, then press **Light together · 3-2-1**.
