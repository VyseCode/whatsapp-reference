import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/whatsapp_ref";
const dbName = new URL(uri).pathname.replace(/^\//, "").split("?")[0];
if (dbName !== "whatsapp_ref") {
  throw new Error(`Refusing to seed database "${dbName}" — expected whatsapp_ref`);
}

const mediaDir = path.resolve(process.env.MEDIA_DIR || "./.media");
fs.mkdirSync(mediaDir, { recursive: true });

const { Schema, Types } = mongoose;
const timestamps = { timestamps: true };

function base(name, collection, fields, indexes) {
  const schema = new Schema(fields, timestamps);
  for (const [spec, options] of indexes) schema.index(spec, options ?? {});
  return mongoose.model(name, schema, collection);
}

const User = base("User", "users", 
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String, required: true, unique: true },
    color: String,
    about: String,
    lastSeen: Date,
  },
  [
    [{ name: "text", phone: "text" }],
    [{ lastSeen: -1 }],
  ],
);
const Contact = base("Contact", "contacts",
  { owner: Schema.Types.ObjectId, contact: Schema.Types.ObjectId, label: String },
  [
    [{ owner: 1, contact: 1 }, { unique: true }],
    [{ owner: 1, label: 1 }],
    [{ contact: 1 }],
  ],
);
const Block = base("Block", "blocks",
  { owner: Schema.Types.ObjectId, blocked: Schema.Types.ObjectId },
  [
    [{ owner: 1, blocked: 1 }, { unique: true }],
    [{ blocked: 1 }],
  ],
);
const Chat = base("Chat", "chats",
  {
    type: String,
    participants: [Schema.Types.ObjectId],
    admins: [Schema.Types.ObjectId],
    name: String,
    description: String,
    iconId: String,
    key: String,
    createdBy: Schema.Types.ObjectId,
    lastMessageAt: Date,
    lastMessagePreview: String,
    archivedBy: [Schema.Types.ObjectId],
  },
  [
    [{ participants: 1, lastMessageAt: -1 }],
    [{ archivedBy: 1, lastMessageAt: -1 }],
    [{ type: 1, lastMessageAt: -1 }],
    [{ key: 1 }, { unique: true, sparse: true }],
    [{ name: "text", description: "text" }],
  ],
);
const Message = base("Message", "messages",
  {
    chat: Schema.Types.ObjectId,
    sender: Schema.Types.ObjectId,
    kind: String,
    text: String,
    mediaId: String,
    replyTo: Schema.Types.ObjectId,
    forwardFrom: Schema.Types.ObjectId,
    editedAt: Date,
    deletedFor: [Schema.Types.ObjectId],
    deletedForEveryone: Boolean,
    deletedAt: Date,
    status: String,
    deliveredTo: [Schema.Types.ObjectId],
    readBy: [Schema.Types.ObjectId],
    readCount: Number,
  },
  [
    [{ chat: 1, _id: -1 }],
    [{ chat: 1, createdAt: -1, _id: -1 }],
    [{ sender: 1, createdAt: -1 }],
    [{ chat: 1, text: "text" }],
    [{ mediaId: 1 }],
  ],
);
const Reaction = base("Reaction", "reactions",
  { message: Schema.Types.ObjectId, user: Schema.Types.ObjectId, emoji: String },
  [
    [{ message: 1, user: 1 }, { unique: true }],
    [{ message: 1, emoji: 1 }],
  ],
);
const Story = base("Story", "stories",
  {
    owner: Schema.Types.ObjectId,
    kind: String,
    text: String,
    mediaId: String,
    expiresAt: Date,
    viewCount: Number,
  },
  [
    [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
    [{ owner: 1, createdAt: -1 }],
    [{ expiresAt: -1 }],
  ],
);
const StoryView = base("StoryView", "storyviews",
  { story: Schema.Types.ObjectId, viewer: Schema.Types.ObjectId },
  [
    [{ story: 1, viewer: 1 }, { unique: true }],
    [{ viewer: 1, createdAt: -1 }],
  ],
);
const Media = base("Media", "media",
  {
    owner: Schema.Types.ObjectId,
    filename: String,
    mime: String,
    size: Number,
    path: String,
    idemKey: String,
  },
  [
    [{ owner: 1, idemKey: 1 }, { unique: true, sparse: true }],
    [{ owner: 1, createdAt: -1 }],
  ],
);
const RateLimit = base("RateLimit", "ratelimits",
  { key: String, windowStart: Date, count: Number },
  [
    [{ key: 1, windowStart: 1 }, { unique: true }],
    [{ createdAt: 1 }, { expireAfterSeconds: 3600 }],
  ],
);
const allModels = [
  User, Contact, Block, Chat, Message, Reaction,
  Story, StoryView, Media, RateLimit,
];

let seedState = 20261127;
function rnd() {
  seedState = (seedState * 16807) % 2147483647;
  return (seedState - 1) / 2147483646;
}
function pick(arr) {
  return arr[Math.floor(rnd() * arr.length)];
}
let idCounter = 0;
function orderedId(date) {
  idCounter += 1;
  const seconds = Math.floor(date.getTime() / 1000).toString(16).padStart(8, "0");
  return new Types.ObjectId(seconds + idCounter.toString(16).padStart(16, "0"));
}

const people = [
  ["Maya Chen", "maya@relay.test", "+1555010001", "#147d63", "Product designer. Trail runner."],
  ["Devon Brooks", "devon@relay.test", "+1555010002", "#b0643d", "Coffee, code, and old cameras."],
  ["Priya Raman", "priya@relay.test", "+1555010003", "#395f9e", "Ask me about gardens."],
  ["Noah Fischer", "noah@relay.test", "+1555010004", "#7a4f8f", "Weekend hiker."],
  ["Amara Okafor", "amara@relay.test", "+1555010005", "#a4473f", "Ceramics and city walks."],
  ["Leo Martinez", "leo@relay.test", "+1555010006", "#2f6f7c", "Design systems nerd."],
  ["Sofia Lindqvist", "sofia@relay.test", "+1555010007", "#b8802f", "Always reading two books."],
  ["Kwame Mensah", "kwame@relay.test", "+1555010008", "#4c6b3c", "Cyclist. Bread baker."],
  ["Hana Sato", "hana@relay.test", "+1555010009", "#8c4a6b", "Ceramics studio on Vine St."],
  ["Ibrahim Ali", "ibrahim@relay.test", "+1555010010", "#345b6b", "Football on Sundays."],
  ["Elena Rossi", "elena@relay.test", "+1555010011", "#94572c", "Slow mornings, sharp ideas."],
  ["Tomas Novak", "tomas@relay.test", "+1555010012", "#566b33", "Building small useful things."],
];

const lines = [
  "Morning! Are we still on for the trail at 8?",
  "Yes — meet at the north lot, I'll bring extra water.",
  "Sent you the route, it's about 6 km with a steep bit near the ridge.",
  "That last climb was brutal but the view was worth it.",
  "I uploaded the photos from Saturday, finally sorted them.",
  "Can you take a look at the mockups before the sync?",
  "Looks good overall. The spacing on the second screen feels tight.",
  "Agreed, I'll loosen it and push an update tonight.",
  "Reminder: design review moved to 3pm.",
  "Thanks, I updated the calendar invite.",
  "Did you get a chance to try the new coffee place on 5th?",
  "Not yet, but I passed it yesterday and it was packed.",
  "The book club pick arrived — starting chapter one tonight.",
  "I'm halfway through, the ending already has me guessing.",
  "Anyone up for a quick game on Sunday?",
  "Count me in. I can bring the ball and cones.",
  "The neighborhood meeting is Thursday at the community hall.",
  "I'll be there. Could you grab a foldable chair for me?",
  "Just saw the forecast — rain all afternoon, let's move indoors.",
  "Good call. I'll book the back room.",
  "That screenshot you sent didn't come through on my phone.",
  "Trying again now — let me know if you see it.",
  "Perfect, got it this time. Thanks!",
  "I forwarded the article you mentioned, thought you'd like it.",
  "Read it on the train, great find.",
  "Could you double-check the numbers in the report?",
  "Checked them, everything lines up with the sheet.",
  "Nice. Let's ship it then.",
  "Heads up: I'll be offline for a few hours this afternoon.",
  "No problem, I'll handle anything urgent.",
  "The rosemary in the garden bed finally bloomed.",
  "No way, send a picture!",
  "Done — the colors are better than I expected.",
  "We should do this more often, it was actually fun.",
  "Agreed. Same time next week?",
  "Works for me.",
  "I left my keys at the studio, can you grab them tomorrow?",
  "Of course, I'll swing by in the morning.",
  "The new playlist is on — fair warning, it's a long one.",
  "Perfect for the drive home.",
  "Did the parcel arrive?",
  "It did, thank you! Everything is intact.",
];

const groupTopics = [
  "Weekly plan is up in the doc — add your items by tonight.",
  "I moved our check-in to Friday morning.",
  "Reminder that the signup sheet closes on Sunday.",
  "Photos from the last meetup are in the shared album.",
  "Can someone bring a speaker this weekend?",
  "I'll take care of the snacks.",
  "Quick vote: Saturday 10am or 11am?",
  "11am works better for me.",
  "The venue confirmed our booking.",
  "Great, I'll update the group.",
];

const emojis = ["👍", "❤️", "😂", "🙏", "🔥"];

async function main() {
  await mongoose.connect(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db;
  if (db.databaseName !== "whatsapp_ref") {
    throw new Error(`Refusing to wipe ${db.databaseName}`);
  }
  await db.dropDatabase();
  await Promise.all(allModels.map((m) => m.init()));

  const passwordHash = await bcrypt.hash("password123", 10);
  const now = Date.now();
  const userDocs = people.map(([name, email, phone, color, about], i) => ({
    _id: new Types.ObjectId(),
    name,
    email,
    password: passwordHash,
    phone,
    color,
    about,
    lastSeen: new Date(now - (i % 5 === 0 ? 2 * 60 * 1000 : (i + 1) * 9 * 60 * 1000)),
  }));
  await User.insertMany(userDocs);
  const u = userDocs.map((d) => d._id);

  const blocks = [
    { owner: u[0], blocked: u[11] },
    { owner: u[5], blocked: u[9] },
    { owner: u[8], blocked: u[1] },
  ];
  await Block.insertMany(blocks);
  const blocked = new Set(blocks.map((b) => `${b.owner}:${b.blocked}`));

  const contacts = [];
  for (let i = 0; i < u.length; i += 1) {
    for (let step = 1; step <= 7; step += 1) {
      const j = (i + step) % u.length;
      if (blocked.has(`${u[i]}:${u[j]}`) || blocked.has(`${u[j]}:${u[i]}`)) continue;
      contacts.push({
        owner: u[i],
        contact: u[j],
        label: step === 1 ? "Family" : "",
      });
    }
  }
  await Contact.insertMany(contacts);

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAF0lEQVQoU2NkYGD4z0AEYBxVSF+FAB7sBAcP7ZcqAAAAAElFTkSuQmCC",
    "base64",
  );
  const mediaDocs = [0, 1, 2].map((i) => {
    const id = new Types.ObjectId().toString();
    fs.writeFileSync(path.join(mediaDir, id), png);
    return {
      _id: new Types.ObjectId(id),
      owner: u[i === 0 ? 0 : i === 1 ? 2 : 6],
      filename: `photo-${i + 1}.png`,
      mime: "image/png",
      size: png.length,
      path: path.join(mediaDir, id),
      idemKey: `seed-${i}`,
    };
  });
  await Media.insertMany(mediaDocs);

  const directPairs = [
    [0, 1], [0, 2], [0, 3], [1, 2], [1, 4], [2, 3], [3, 5],
    [4, 6], [5, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 0],
  ];
  const groupSpecs = [
    { name: "Weekend Trail Crew", desc: "Routes, gear and early starts.", members: [0, 1, 2, 3] },
    { name: "Design Sync", desc: "Mockups, feedback and ship dates.", members: [2, 4, 5, 6, 7] },
    { name: "Neighborhood Watch", desc: "What's happening on our block.", members: [0, 6, 8, 10] },
    { name: "Book Club", desc: "One book a month, no spoilers.", members: [1, 3, 7, 9, 11] },
    { name: "Soccer Sunday", desc: "Teams are set every week.", members: [4, 8, 10, 11] },
    { name: "Project Aurora", desc: "Small build, big ambition.", members: [0, 2, 5, 9] },
  ];

  const chatDocs = [];
  for (const [a, b] of directPairs) {
    const key = [u[a].toString(), u[b].toString()].sort().join(":");
    chatDocs.push({
      _id: new Types.ObjectId(),
      type: "direct",
      participants: [u[a], u[b]],
      admins: [],
      name: "",
      description: "",
      iconId: "",
      key,
      createdBy: u[a],
      lastMessageAt: new Date(now),
      lastMessagePreview: "No messages yet",
      archivedBy: [],
    });
  }
  for (const spec of groupSpecs) {
    chatDocs.push({
      _id: new Types.ObjectId(),
      type: "group",
      participants: spec.members.map((i) => u[i]),
      admins: [u[spec.members[0]], u[spec.members[1]]],
      name: spec.name,
      description: spec.desc,
      iconId: "",
      createdBy: u[spec.members[0]],
      lastMessageAt: new Date(now),
      lastMessagePreview: "No messages yet",
      archivedBy: [],
    });
  }
  await Chat.insertMany(chatDocs);

  const messageDocs = [];
  const reactionDocs = [];
  const globalMessages = [];
  let clock = now - 21 * 24 * 60 * 60 * 1000;

  chatDocs.forEach((chat, chatIndex) => {
    const isGroup = chat.type === "group";
    const count = 14 + ((chatIndex * 5) % 24);
    const pool = isGroup ? groupTopics : lines;
    const chatMessages = [];

    for (let n = 0; n < count; n += 1) {
      clock += 60 * 1000 + Math.floor(rnd() * 8 * 60 * 1000);
      const senderIndex = isGroup
        ? chat.participants[(n + chatIndex) % chat.participants.length]
        : chat.participants[n % 2];
      const image = n === 6 && chatIndex % 3 === 0;
      const replyTarget =
        n > 3 && n % 5 === 0 ? chatMessages[n - 2] : null;
      const forwardTarget = n > 8 && n % 11 === 0 ? pick(globalMessages) : null;
      const readers = chat.participants.filter((p) => {
        if (p.equals(senderIndex)) return false;
        if (n === count - 1 && p.equals(chat.participants[0])) return false;
        return n < count - 1 || rnd() > 0.35;
      });
      const deletedEverywhere = n === count - 4 && chatIndex % 4 === 0;
      const msg = {
        _id: orderedId(new Date(clock)),
        chat: chat._id,
        sender: senderIndex,
        kind: image ? "image" : "text",
        text: image ? "Here's the photo I promised." : pool[(n + chatIndex * 3) % pool.length],
        mediaId: image ? mediaDocs[chatIndex % mediaDocs.length]._id.toString() : "",
        replyTo: replyTarget ? replyTarget._id : null,
        forwardFrom: forwardTarget ? forwardTarget._id : null,
        editedAt: n % 13 === 5 ? new Date(clock + 90000) : null,
        deletedFor: n % 17 === 9 ? [chat.participants[(chatIndex + 1) % chat.participants.length]] : [],
        deletedForEveryone: deletedEverywhere,
        deletedAt: deletedEverywhere ? new Date(clock + 120000) : null,
        status: readers.length === chat.participants.length - 1 ? "read" : "delivered",
        deliveredTo: chat.participants.filter((p) => !p.equals(senderIndex)),
        readBy: readers,
        readCount: readers.length,
        createdAt: new Date(clock),
        updatedAt: new Date(clock + 60000),
      };
      messageDocs.push(msg);
      chatMessages.push(msg);
      globalMessages.push(msg);

      if (n % 4 === 1 && !deletedEverywhere) {
        const usedUsers = new Set();
        const reactionCount = 1 + Math.floor(rnd() * 2);
        for (let r = 0; r < reactionCount; r += 1) {
          const reactor = chat.participants[Math.floor(rnd() * chat.participants.length)];
          if (usedUsers.has(reactor.toString())) continue;
          usedUsers.add(reactor.toString());
          reactionDocs.push({
            message: msg._id,
            user: reactor,
            emoji: emojis[Math.floor(rnd() * emojis.length)],
          });
        }
      }
    }

    const last = chatMessages[chatMessages.length - 1];
    chat.lastMessageAt = last.createdAt;
    chat.lastMessagePreview = last.deletedForEveryone ? "This message was deleted" : last.text;
  });

  await Message.insertMany(messageDocs);
  await Reaction.insertMany(reactionDocs);
  await Chat.bulkWrite(
    chatDocs.map((chat) => ({
      updateOne: {
        filter: { _id: chat._id },
        update: {
          $set: {
            lastMessageAt: chat.lastMessageAt,
            lastMessagePreview: chat.lastMessagePreview,
            archivedBy: [],
          },
        },
      },
    })),
  );

  await Chat.updateOne(
    { type: "direct", key: [u[0].toString(), u[1].toString()].sort().join(":") },
    { $set: { archivedBy: [u[0]] } },
  );
  await Chat.updateOne(
    { name: "Book Club" },
    { $set: { archivedBy: [u[1]] } },
  );

  const storyDocs = [];
  for (let i = 0; i < 8; i += 1) {
    const storyCount = 2 + (i % 3);
    for (let s = 0; s < storyCount; s += 1) {
      const created = new Date(now - (s === storyCount - 1 && i % 2 === 0 ? 23 : s * 5 + 1) * 60 * 60 * 1000);
      const expires = new Date(created.getTime() + 24 * 60 * 60 * 1000);
      storyDocs.push({
        _id: new Types.ObjectId(),
        owner: u[i],
        kind: s === 1 && i % 3 === 0 ? "image" : "text",
        text: pick([
          "Morning light on the ridge today.",
          "New studio setup — finally organized.",
          "Found a tiny bookstore with a great selection.",
          "Training run done before the rain.",
          "This little ceramic bowl took three attempts.",
          "Weekend plans: read, rest, repeat.",
          "Trying a new recipe tonight.",
          "The city looks good from up here.",
        ]),
        mediaId: s === 1 && i % 3 === 0 ? mediaDocs[2]._id.toString() : "",
        expiresAt: expires,
        viewCount: 0,
        createdAt: created,
        updatedAt: created,
      });
    }
  }
  const insertedStories = await Story.insertMany(storyDocs);
  const viewerDocs = [];
  const viewCounts = insertedStories.map(() => 0);
  for (let s = 0; s < insertedStories.length; s += 1) {
    const count = Math.floor(rnd() * 7);
    const used = new Set();
    for (let v = 0; v < count; v += 1) {
      const viewer = u[Math.floor(rnd() * u.length)];
      if (viewer.equals(storyDocs[s].owner) || used.has(viewer.toString())) continue;
      used.add(viewer.toString());
      viewCounts[s] += 1;
      viewerDocs.push({ story: insertedStories[s]._id, viewer });
    }
  }
  await StoryView.insertMany(viewerDocs);
  await Story.bulkWrite(
    insertedStories.map((story, i) => ({
      updateOne: { filter: { _id: story._id }, update: { $set: { viewCount: viewCounts[i] } } },
    })),
  );

  const counts = {};
  for (const model of allModels) {
    counts[model.modelName] = await model.countDocuments({});
  }
  console.log("Seed complete (whatsapp_ref):", JSON.stringify(counts, null, 2));
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
