# Diamond Studio

[Open Diamond Studio](https://samuelmm97.github.io/diamond-design-demo/) to explore a private AI jewelry consultation. The public page compares two illustrative oval rings. New conversations require an invitation from the host.

## Try a design

1. Text Lia in your own words. For example, “I’m looking for an oval lab diamond on a plain yellow gold band. Can it sit low enough for everyday wear?”
2. Optionally attach a close-up photo or a sketch of the jewelry. Tell Lia what you want to keep or change. For example, “Can we keep the woven shape and use white gold for my round diamond?” You can also send the picture by itself and discuss it first.
3. Enter your demo invitation when prompted. Never enter an API key. Lia can answer questions about settings or prepare a design when the main details are clear.
4. Ask for a change, such as “Add a little pavé to the shoulders and keep the rest the same.” Choose **Compare to photo** to see the original and preview side by side. You can also compare two AI versions or save a concept image.
5. Open **Jeweler brief** to review the buyer’s requests, proposed details, budget, timing and open questions. Save the draft locally or simulate a handoff. Nothing is sent to a jeweler.

## Preview timing

A visual arrives as a separate message after AI generation. **Private demo** lets you choose delivery as soon as the image is ready or a scheduled reveal after about two minutes. If generation takes longer, delivery waits for the actual image. Once it’s ready, **Show now** or a new message reveals it early.

You can draft and queue a follow-up during generation or cancel the reveal. An in-progress request may still count. Each preview uses one signed request. If the connection drops, the app checks for the same image automatically. **Check preview** retries delivery without ordering a new generation. Results expire after 15 minutes or when the chat expires, whichever comes first.

After a reload, choose **Resume** and re-enter the same invitation. A temporary encrypted copy in this browser tab keeps the conversation, brief and most recent AI concept for up to one hour when browser storage is available. The recovery copy includes the reduced reference photo but excludes your invitation and original file. Large sessions may omit older previews or older photos. Save anything important before leaving the tab. **Start over** clears the local copy and keeps the invitation in memory until the page closes. It does not reset the shared allowance.

## Privacy and limits

Use fictional examples. Leave out personal or payment details. Choose a jewelry-only picture you have permission to share, without faces, private labels or identifying text. The browser accepts still JPEG, PNG and WebP files up to 8 MB, reduces the picture to at most 640 pixels on its longest side and removes file metadata. The visual content remains visible. OpenAI processes the latest reduced photo with your messages and as the direct source of image edits, including revisions. Attach another picture to replace the active reference or start over to remove it. The service checks that each image edit uses the same photo and temporarily encrypts pending requests and results so an interrupted download can resume.

By default, Lia asks the image editor to keep the reference outline, setting, proportions and stone arrangement and change only the requested details. Ask for a redesign if you want the picture used as inspiration instead. A previous AI concept is used for revisions only in a conversation without a photo. AI edits can still differ from the original. Compare them carefully and ask the jeweler to check measurements and feasibility.

GPT-6.3 Astra guides the consultation and prepares the brief. GPT Image 2.6 Flare creates and edits illustrations. The interface reports service errors. Each chat can last up to an hour with up to seven messages and four previews, subject to the invitation’s remaining allowance.

AI illustrations are concepts. A jeweler must verify proportions, setting security, stone details, feasibility, availability, price and timing. This prototype has no messaging, shop, ordering or payment integration.

## Project

GitHub Pages serves this static site without a build step. The private service and its credentials are separate. Both example illustrations were created for this demo. The DM Sans and Cormorant Garamond fonts use the SIL Open Font License 1.1. The licenses are in `assets`.
