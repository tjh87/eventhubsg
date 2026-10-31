/** Event archetype gallery (user-supplied satire cards). */
export type Archetype = { name: string; sub: string; desc: string; image: string };

export const ARCHETYPES: Archetype[] = [
  {
    "name": "The Food Zombie",
    "sub": "Free-Food Scavengers",
    "desc": "Typically found hovering near the perimeter of catered tech events or lingering by the charcuterie boards long after a keynote has ended. They arrive with empty backpacks or tote bags and little interest in the actual panel discussions or software demos. Mostly there for the food and hog buffet lines.",
    "image": "/__l5e/assets-v1/278c7256-d396-421d-bcfb-f55d9ff44d46/archetype-1.jpg"
  },
  {
    "name": "The Pitch-Deck Predator",
    "sub": "The Inevitable Founder",
    "desc": "Recognizable by their crisp Patagonia vests, unnervingly unblinking eye contact, and the immediate deployment of the phrase “We're disrupting the $40 billion spatial-compute adjacent space.” They will corner anyone at a convention booth, laptop in hand showing their pitch chart, trapping them in a three-minute monologue about seed rounds, valuation caps, and fractionalized real estate.",
    "image": "/__l5e/assets-v1/a6ab2d30-8fb5-420d-b362-daddc0c7a790/archetype-2.jpg"
  },
  {
    "name": "The VC Tourist",
    "sub": "The Trend Chaser",
    "desc": "Associate-level venture capitalists who drift through maker fairs and robotics tournaments holding iPads, nodding sagely at things they do not understand. They pepper exhausted builders with shallow buzzwords (“Are you leveraging decentralized synergy workflows?”) and ask obnoxious questions like, “So, can this robot be pivoted into a direct-to-consumer lifestyle brand?”",
    "image": "/__l5e/assets-v1/e6c19431-4f0a-47af-aa82-59135e422403/archetype-3.jpg"
  },
  {
    "name": "The Swag Goblin",
    "sub": "The Merch Hoarder",
    "desc": "Similar to the Food Zombie, but with a hyper-fixation on branded corporate merch. They will wait in 45-minute lines for a medium-weight poly-blend t-shirt stamped with a cloud-infrastructure company's defunct logo, aggressively collecting webcam covers, branded stress balls, stickers and other merch.",
    "image": "/__l5e/assets-v1/9354906f-7fe1-42c5-9f95-53aa682a6466/archetype-4.jpg"
  },
  {
    "name": "The Ex-Colleague Ghost",
    "sub": "The Unwanted Blast from the Past",
    "desc": "Former colleagues or startup peers who pop up unexpectedly at events, mixers or alumni happy hours. They carry baggage from past project crunches, shared university housing, or old academic alliances.",
    "image": "/__l5e/assets-v1/32036444-83d3-40c6-8b34-5f26be1f0a53/archetype-5.jpg"
  },
  {
    "name": "The Overclocked Intern",
    "sub": "The Caffeine-Fueled Novice",
    "desc": "Bright-eyed, sleep-deprived college undergrads who have consumed four Red Bulls before noon and talk at 180 words per minute about kernel compilation and LLM fine-tuning. They treat every casual convention floor conversation like a high-stakes thesis defense.",
    "image": "/__l5e/assets-v1/45a82280-579c-495c-bea1-9452a1a29184/archetype-6.jpg"
  },
  {
    "name": "Badge Snipers",
    "sub": "",
    "desc": "Networking opportunists who scan multiple name badges at once with a handheld device or their eyes while mid-conversation. They constantly look over people's shoulders to see if someone more important, higher-profile, or wealthier is walking by, and they never make eye contact above the lanyard.",
    "image": "/__l5e/assets-v1/baf71be6-209a-4e33-945f-90db76cbdb5d/archetype-7.jpg"
  },
  {
    "name": "Pitch Vampires",
    "sub": "",
    "desc": "Founders or aspiring entrepreneurs who hijack open microphone Q&A sessions or casual networking chats for ten straight minutes. Instead of asking a question, they use the time to pitch their own pre-seed crypto wrapper or startup idea, draining the life force out of the entire room.",
    "image": "/__l5e/assets-v1/b16eedf8-81d3-420e-84fe-5cb66a5c1349/archetype-8.jpg"
  },
  {
    "name": "Pantry Squirrels",
    "sub": "",
    "desc": "Overly thrifty attendees who hoard office or event snacks on an industrial scale. They are often spotted at the coffee urns dumping 14 Splenda packets and 6 mini-creamers into their laptop bags to store winter calories for future quarters.",
    "image": "/__l5e/assets-v1/eab6ee77-c582-4710-b20d-5d90322b422a/archetype-9.jpg"
  },
  {
    "name": "The Credit Hunter",
    "sub": "The Free-Tier Forager",
    "desc": "Ruthlessly resourceful attendees who never pay full price for anything. They hunt API credits, cloud credits, product credits, free trials, promo codes and referral bonuses with spreadsheet-level precision, juggling burner emails and expiry dates to keep the free tier alive forever. They will ask a booth staffer “is there a startup credits programme?” before they ask what the product actually does, and they treat a $200 credit code like a trophy.",
    "image": "/__l5e/assets-v1/e20a9625-55bb-4b40-b788-3ff6197a8f19/archetype-10.jpg"
  },
  {
    "name": "The Hackathon Hermit",
    "sub": "The Keyboard Camper",
    "desc": "Arrives with a mechanical keyboard, noise-cancelling headphones and a sleeping bag mentality, and codes straight through the keynotes. Meals are eaten at the desk, breaks are for debugging, and they submit at 3am looking exactly as fresh as they did at 9am.",
    "image": "/__l5e/assets-v1/d91ba1b7-271d-46e1-916b-a067fe17c99d/archetype-11.jpg"
  },
  {
    "name": "The Demo Dodger",
    "sub": "The Live-Demo Avoider",
    "desc": "Slips out just before any live demo starts and reappears in time for the Q&A, having read the docs instead. They have seen too many demos crash on stage, and they would rather trust a README than a presenter with a live terminal.",
    "image": "/__l5e/assets-v1/8f1a84b9-4a9c-4476-bb67-a4ab7dd109cf/archetype-12.jpg"
  },
  {
    "name": "The Keynote Ghost",
    "sub": "The Front-Row Phantom",
    "desc": "Appears only for the opening keynote, front row, phone out, photographing every slide. They vanish before the networking starts, leaving only a mysteriously empty seat and a perfectly captured slide deck on social media.",
    "image": "/__l5e/assets-v1/a41495ac-075d-42a9-b33e-e8997f804153/archetype-13.jpg"
  },
  {
    "name": "The Sticker Trader",
    "sub": "The Laptop Decorator",
    "desc": "Treats stickers like currency, negotiating trades for rare holographic ones and covering their laptop in layers of conference history. They will queue for a sticker they already own, just to trade it for one they do not.",
    "image": "/__l5e/assets-v1/c4a0f06c-d6fa-4854-a34d-9aa88e94e862/archetype-14.jpg"
  },
  {
    "name": "The Speaker Selfie Hunter",
    "sub": "The Stage-Door Collector",
    "desc": "Waits by the stage door after every talk, phone already in selfie mode, collecting a photo with every speaker on the programme. They have never actually asked a speaker a question, but their camera roll is a complete conference yearbook.",
    "image": "/__l5e/assets-v1/c6eaa40b-3a1f-437c-83cc-c3452fa18039/archetype-15.jpg"
  },
  {
    "name": "The Early-Bird Queuer",
    "sub": "The Doors-Open Camper",
    "desc": "Arrives an hour before the doors open, first in line, coffee in hand, already memorised the schedule. They get the front-row seat, the first swag bag, and a slightly smug look as everyone else files in late.",
    "image": "/__l5e/assets-v1/e1ffc2e6-35a2-43bc-9164-9293145bc735/archetype-16.jpg"
  },
  {
    "name": "The Co-working Squatter",
    "sub": "The Remote Office Camper",
    "desc": "Treats the conference as a free co-working space, camped at a corner table on Zoom calls all day with “sorry, I'm at a conference” as their background excuse. They have not seen a single talk, but their inbox is at zero.",
    "image": "/__l5e/assets-v1/d3a71768-0027-449c-b1cd-9c1ff03c6121/archetype-17.jpg"
  },
  {
    "name": "The Early Leaver",
    "sub": "The 3pm Ghost",
    "desc": "There for the morning, gone by mid-afternoon every day. They slip out during the post-lunch slump, beat the traffic, and miss the closing keynote with the cheerful confidence of someone who has already seen enough.",
    "image": "/__l5e/assets-v1/9e6f8901-4375-47ba-854d-e0cc4ac537f2/archetype-18.jpg"
  }
];
