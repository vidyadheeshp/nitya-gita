# Daily email: today's posts, ready to paste

Every morning at about **5:45 AM IST** you get one email with today's text for **WhatsApp** (group or channel),
**LinkedIn**, **X** and **Instagram**, and the share pictures attached. The shloka opens on the site at 6:00 AM, so
post at or after 6:00 AM.

It runs in **Google Apps Script** under your own Google account and mails that same account. No address, password
or secret is stored in this repository, and nothing is posted for you: you copy and paste.

## Set-up (about 5 minutes, once)

1. Go to **script.google.com**, signed in to the Google account that should get the mail, and choose **New project**.
   Name it "Nitya Gita morning post".
2. Replace everything in `Code.gs` with the contents of [apps-script/daily-post-email.gs](apps-script/daily-post-email.gs).
   Save (Ctrl+S).
3. In the function menu pick **setUp** and press **Run**.
4. Google asks for permission (send mail as you, fetch a web page, run on a timer). It warns that the app is
   unverified, because it is your own script: choose **Advanced**, then **Go to Nitya Gita morning post**, then **Allow**.
5. A test mail for today arrives straight away, and the daily timer is created.

To also send the same mail to someone else (your brother, for example), put their address in `ALSO_SEND_TO` at the top
of the script and save.

## What each morning's mail contains

- the posts for WhatsApp, LinkedIn, X and Instagram, each between lines so you can copy it whole
- the **tall** picture (for WhatsApp, Instagram, LinkedIn) and the **wide** one (for X) as attachments
- **how many days of approved shlokas are left**, with a warning when fewer than 3 remain

If there is **no approved shloka for today**, you still get a mail, with the subject "NO shloka ready for today", so a
silent gap never goes unnoticed. Approve the verse (`node tools/approve.mjs 1.2`), push, wait about a minute, then run
`sendTodaysPost` again from the script editor.

## Day to day

- **Test any time:** open the script, choose `sendTodaysPost`, press **Run**.
- **Stop the emails:** in the script editor open **Triggers** (the clock icon) and delete the trigger.
- **Change the wording:** the post texts are written in `src/messages.mjs`; push, and tomorrow's mail uses them.
- The mail reads `daily-posts.json` from the live site. It lists today's shloka and the next two, and only approved ones.
