# Diamond Studio

A private, invitation-only prototype for designing jewelry in a text conversation. The public page shows an example from a genuine AI consultation. The lettering, settings and stones in generated images are illustrative. A jeweler must confirm dimensions, construction, materials, availability, price and timing.

## Try the consultation

1. Open [Diamond Studio](https://samuelmm97.github.io/diamond-design-demo/) and describe an original piece in your own words. Include anything important to you, such as fit, a personal motif or a target budget.
2. When prompted, enter the demo invitation supplied separately by your host. Never enter an API key.
3. Ask for a specific change. You can compare the new image with the previous version.
4. Open **Jeweler brief** to review buyer preferences, suggested details and questions for the bench. You can save the draft and the image locally. **Simulate handoff** only updates the screen.
5. **Start over** clears this conversation. The invitation has a shared, limited allowance across conversations. Refreshing clears this tab.

## Privacy and limits

Use fictional examples only. Never provide personal details or payment information. Design messages and prior generated images are processed by OpenAI through a separate, authenticated service. This prototype places no orders, sends no external messages and has no shop, inbox or payment integration.

A consultation may last up to one hour, seven design messages and four images, subject to invitation availability. The server uses GPT-6.3 Astra for the conversation and brief, and GPT Image 2.6 Flare for concept generation and image edits. If either service is unavailable, the interface shows the issue.

## Project

GitHub Pages serves the static interface from this repository. There is no build step. The private server and credentials are separate. Local copies and forks cannot enable the private service by changing the web page.

The two example brooch images were generated for this prototype. The bundled DM Sans and Cormorant Garamond fonts use the SIL Open Font License 1.1. The licenses are in `assets`.
