# eBay Title Optimizer — free tool for resellers

**Better titles = more sales.** This little tool takes a spreadsheet of your
items and writes you a keyword-rich, buyer-focused eBay title for each one —
80 characters, front-loaded with the words buyers actually type. It runs on your
own computer, for free, with no account and no sign-up.

Think of your title like the sign on a store window. eBay's search only "reads"
the first part of the sign clearly, and a shopper walking by only glances at the
front. So the trick is simple: put the words people search for at the FRONT, and
don't waste a single character. This tool does that for you, every time, the same
way.

## Before & after

Here's the same jacket, listed two ways:

> **Before:** `Carhartt Jacket Brown`
>
> **After:** `Carhartt Mens Jacket XL Brown Quilted Workwear Heavy Duty`

The "after" title fills the space with the exact words a Carhartt buyer types —
`Mens`, `XL`, `Workwear`, `Heavy Duty` — so it shows up in more searches. That's
the whole game.

---

## Quick start (about 5 minutes)

You do NOT need to know how to code. You'll copy and paste three commands.

### Step 1 — install Node (one time only)

Node is the free program that runs this tool. If you've never installed it:

1. Go to **https://nodejs.org**
2. Click the big green **"LTS"** download button.
3. Open the file it downloads and click Next / Continue until it's done.

To check it worked, open your terminal and paste this, then press Enter:

- **Mac:** press `Cmd + Space`, type `Terminal`, press Enter.
- **Windows:** press the Start key, type `PowerShell`, press Enter.

```
node --version
```

If you see something like `v20.11.0`, you're ready. (Any version 18 or higher is fine.)

### Step 2 — get into the tool's folder

Download this tool (or unzip it), then in your terminal type `cd ` (with a space
after it) and drag the folder onto the terminal window, then press Enter. It will
look something like:

```
cd ~/Downloads/vetflip-title-tool
```

### Step 3 — run it on the included example

```
node optimize-titles.mjs
```

That's it. You'll see a few finished titles print out, and a new file called
**`example-items-optimized.csv`** appears in the folder. Open it in Excel,
Google Sheets, or Numbers — there's a new `optimized_title` column at the end.

### Step 4 — run it on YOUR items

Make a spreadsheet with these column headers (exactly these names), fill in your
items, and **Save As → CSV**:

| brand | item_type | size | condition | color | gender | key_features |
| --- | --- | --- | --- | --- | --- | --- |
| Carhartt | Jacket | XL | Pre-Owned | Brown | Mens | Duck Canvas; Quilted |

- `key_features` is just a list of extra details separated by **semicolons (`;`)**.
- Leave any cell blank if you don't have it — the tool just skips it.
- For jeans/pants, you can add a measured fit like `fits 34x32` and the tool
  adds `(fits 34x32)` to the title — but only when it's different from the tag
  size (that difference is what buyers actually want to know).

Then run it on your file (put your file's name where `my-items.csv` is):

```
node optimize-titles.mjs my-items.csv my-titles.csv
```

Open `my-titles.csv` and copy the titles into your listings. Done.

---

## Put it on autopilot (a daily scheduled job)

A **cron job** is just a way to tell your computer "run this command
automatically at the same time every day, without me." Handy if you export your
listings to a folder and want fresh titles waiting for you each morning.

Say you drop your daily export at `~/reseller/todays-items.csv`. Here's a
scheduled job that optimizes it every day at 7:00 AM.

**On a Mac or Linux computer**, in your terminal type `crontab -e`, press Enter,
then add this one line (press `i` to type, paste it, then press `Esc` and type
`:wq` and Enter to save):

```
0 7 * * * cd ~/reseller && node ~/Downloads/vetflip-title-tool/optimize-titles.mjs todays-items.csv todays-titles.csv
```

Reading that line left to right: `0 7 * * *` means "at minute 0 of hour 7, every
day." The rest is the exact same command you already ran by hand.

**On Windows**, use the built-in **Task Scheduler** app: create a Basic Task,
set it to Daily at 7:00 AM, choose "Start a program", point it at `node`, and put
the script path and your file names in the "arguments" box.

That's autopilot: your titles get rewritten every morning while you sleep.

---

## Level up: point an AI agent at it 🤖

Here's where it gets fun. Instead of running commands yourself, you can install
an **AI agent** — an assistant that lives in your terminal and does the work when
you just *ask* it in plain English. The most popular one is **Claude Code**.

Think of it like hiring an assistant who already knows how to use this tool. You
say "optimize my new listings," and it does it.

### Install Claude Code (one time)

In your terminal, paste this and press Enter:

```
npm install -g @anthropic-ai/claude-code
```

(That `npm` command came free with Node in Step 1.) Then start it from inside the
tool's folder:

```
cd ~/Downloads/vetflip-title-tool
claude
```

The first time, it walks you through a quick sign-in. After that, you're talking
to your agent.

### Just ask it

Now type requests in plain English, for example:

> *"Run optimize-titles.mjs on my-items.csv and save the result as my-titles.csv."*

> *"Add my brand 'Filson' to keyword-rules.json — it should map to Outdoor and
> Workwear — then re-run the optimizer."*

> *"Look at the titles it produced and tell me which three could be stronger."*

The agent reads the folder, runs the tool, edits the keyword file for you, and
explains what it did. No commands to memorize.

> Prefer a different agent? **OpenAI's Codex CLI**, **Gemini CLI**, and others
> work the same way — install them, `cd` into this folder, and ask them to run
> `optimize-titles.mjs`. The tool doesn't care which agent points at it.

There's also a ready-made prompt in **`agent/title-optimizer-prompt.md`** you can
paste straight into Claude, ChatGPT, or Gemini in your browser — no install at
all — to optimize titles by chatting. And for batch runs through an API, there's
an optional `agent/optimize-with-llm.mjs` (needs your own API key; the free
script above needs nothing).

---

## The advanced frontier — where this is really headed

Everything above stops at one step short of the dream: you still copy the titles
into eBay yourself.

The truly hard part — the part that actually moves the needle — is **closing that
last gap**: an automated system that logs into your live eBay and Poshmark store,
finds your weak titles on its own, checks what's actually *selling* right now,
rewrites them, and safely pushes the revised titles back to your live
listings — with guardrails so it never breaks a listing or overwrites a title you
edited by hand. That means real store authentication, write-back to the
marketplace, sell-through data, and safety checks. It's a genuinely big build,
and it's the difference between a helpful tool and a system that runs your store.

**That full, closed-loop automation is exactly what we build at
[VetFlip](https://vetflip.com).** This free tool is a real, useful taste of the
approach — the same title philosophy, in your hands today. If you want the
version that does the whole loop for you, that's what we're building. No pressure
either way — this tool is yours to keep and modify regardless.

---

## Customize it for your niche

The tool's "brain" is one plain file: **`keyword-rules.json`**. Open it in any
text editor. You can:

- **Add your own brands.** Under `buyerIntent` → `brand`, add a line like:
  ```json
  "filson": ["Outdoor", "Workwear"],
  ```
  (Lowercase the brand name on the left. Put the buyer-search words on the right.)
- **Add categories or eras** the same way, under `category` and `era`.
- **Fix wording** buyers don't search for, under `wordSwaps` (e.g. `"anorak": "Jacket"`).

Save the file, run the tool again, and your changes take effect immediately. No
coding — it's just a list you're editing.

---

## What's in this folder

```
vetflip-title-tool/
├── README.md                     <- you are here
├── optimize-titles.mjs           <- the free, offline tool (start here)
├── keyword-rules.json            <- the editable "brain" (add your brands)
├── example-items.csv             <- 10 sample items to try it on
├── example-items-optimized.csv   <- what the tool produces from them
├── agent/
│   ├── title-optimizer-prompt.md <- paste into Claude/ChatGPT/Gemini
│   └── optimize-with-llm.mjs     <- optional AI batch runner (needs a key)
├── LICENSE                       <- MIT: use it, change it, share it, freely
└── .gitignore
```

## License

MIT — free to use, modify, and share. See `LICENSE`. Built by resellers, for
resellers. If it helps you, pass it on.
