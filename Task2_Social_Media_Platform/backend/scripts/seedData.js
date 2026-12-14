const User = require('../models/User');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Like = require('../models/Like');
const Follower = require('../models/Follower');
const Notification = require('../models/Notification');
const Bookmark = require('../models/Bookmark');
const { extractHashtags } = require('../utils/hashtags');

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Demo@1234';

const SAMPLE_USERS = [
  {
    fullName: 'Alex Mercer',
    username: 'alex_mercer',
    email: 'alex.mercer@socialconnect.dev',
    bio: 'Full-stack engineer crafting clean web interfaces & scalable APIs. Coffee-powered builder.',
    profilePicture: '/assets/seed/avatar-1.svg',
    coverImage: '/assets/seed/cover-indigo.svg',
    location: 'San Francisco, CA',
    website: 'https://alexmercer.dev'
  },
  {
    fullName: 'Priya Sharma',
    username: 'priya_designs',
    email: 'priya.sharma@socialconnect.dev',
    bio: 'Product Designer obsessed with typography, micro-interactions, and accessible design systems.',
    profilePicture: '/assets/seed/avatar-2.svg',
    coverImage: '/assets/seed/cover-sunset.svg',
    location: 'Bengaluru, India',
    website: 'https://priyasharma.design'
  },
  {
    fullName: 'Daniel Kim',
    username: 'daniel_kim',
    email: 'daniel.kim@socialconnect.dev',
    bio: 'Backend architect & MongoDB enthusiast. Sharing notes on distributed systems and Node.js.',
    profilePicture: '/assets/seed/avatar-3.svg',
    coverImage: '/assets/seed/cover-emerald.svg',
    location: 'Seattle, WA',
    website: 'https://danielkim.io'
  },
  {
    fullName: 'Elena Vance',
    username: 'elena_vance',
    email: 'elena.vance@socialconnect.dev',
    bio: 'Visual storyteller & travel photographer capturing quiet mornings and golden hour skies.',
    profilePicture: '/assets/seed/avatar-4.svg',
    coverImage: '/assets/seed/cover-sunset.svg',
    location: 'Lisbon, Portugal',
    website: 'https://elenavance.studio'
  },
  {
    fullName: 'Marcus Johnson',
    username: 'marcus_codes',
    email: 'marcus.johnson@socialconnect.dev',
    bio: 'JavaScript developer, open-source maintainer, and mentor for aspiring software engineers.',
    profilePicture: '/assets/seed/avatar-5.svg',
    coverImage: '/assets/seed/cover-indigo.svg',
    location: 'Austin, TX',
    website: 'https://marcuscodes.dev'
  },
  {
    fullName: 'Sofia Lopez',
    username: 'sofia_builds',
    email: 'sofia.lopez@socialconnect.dev',
    bio: 'Indie maker shipping minimalist productivity tools. Documenting the journey in public.',
    profilePicture: '/assets/seed/avatar-6.svg',
    coverImage: '/assets/seed/cover-sunset.svg',
    location: 'Madrid, Spain',
    website: 'https://sofiabuilds.co'
  },
  {
    fullName: 'Noah Patel',
    username: 'noah_cloud',
    email: 'noah.patel@socialconnect.dev',
    bio: 'DevOps & Cloud Security engineer. Automating pipelines and hardening Express apps.',
    profilePicture: '/assets/seed/avatar-7.svg',
    coverImage: '/assets/seed/cover-emerald.svg',
    location: 'Toronto, Canada',
    website: 'https://noahcloud.net'
  },
  {
    fullName: 'Kira Takahashi',
    username: 'kira_ui',
    email: 'kira.takahashi@socialconnect.dev',
    bio: 'CSS Grid specialist and motion designer. Making the web feel crisp and responsive.',
    profilePicture: '/assets/seed/avatar-8.svg',
    coverImage: '/assets/seed/cover-indigo.svg',
    location: 'Tokyo, Japan',
    website: 'https://kiraui.jp'
  },
  {
    fullName: 'Liam Carter',
    username: 'liam_writes',
    email: 'liam.carter@socialconnect.dev',
    bio: 'Tech writer & product strategist exploring developer experience and digital minimalism.',
    profilePicture: '/assets/seed/avatar-9.svg',
    coverImage: '/assets/seed/cover-emerald.svg',
    location: 'London, UK',
    website: 'https://liamcarter.blog'
  },
  {
    fullName: 'Olivia Zhang',
    username: 'olivia_ai',
    email: 'olivia.zhang@socialconnect.dev',
    bio: 'Applied ML researcher building practical human-centered tools and data visualizations.',
    profilePicture: '/assets/seed/avatar-10.svg',
    coverImage: '/assets/seed/cover-indigo.svg',
    location: 'Singapore',
    website: 'https://oliviazhang.ai'
  }
];

const SAMPLE_POSTS = [
  {
    authorIndex: 0,
    content: 'Just shipped the new SocialConnect REST API with HTTP-only JWT cookies, rate limiting, and clean Mongoose aggregations! Feels great building everything from scratch with vanilla JS and Express. #webdev #javascript #buildinpublic',
    image: '/assets/seed/post-code.svg',
    minutesAgo: 18
  },
  {
    authorIndex: 1,
    content: 'Hot take: great UI design is mostly knowing what to remove. Whitespace, clear visual hierarchy, and consistent 8px spacing solve 80% of layout clutter. #design #uidesign #minimalism',
    image: '/assets/seed/post-ui.svg',
    minutesAgo: 42
  },
  {
    authorIndex: 3,
    content: 'Chased the last light over the ridge before heading back to the studio. Nothing resets creative fatigue faster than an evening hike. #photography #nature #minimalism',
    image: '/assets/seed/post-sunset.svg',
    minutesAgo: 95
  },
  {
    authorIndex: 2,
    content: 'Database tip of the day: always pair compound unique indexes in MongoDB with clean error handling for duplicate keys (code 11000). Your likes, follows, and bookmarks stay rock-solid even under concurrent requests. #mongodb #backend #webdev',
    image: '',
    minutesAgo: 140
  },
  {
    authorIndex: 4,
    content: 'Spent the morning mentoring two junior developers on REST status codes and input sanitization. Watching concepts click in real time never gets old. #opensource #javascript #coding',
    image: '',
    minutesAgo: 210
  },
  {
    authorIndex: 5,
    content: 'Weekend workspace refresh! Kept only the essentials on the desk and switched to a dark-mode editorial workflow for deep focus sprints. #buildinpublic #productivity #minimalism',
    image: '/assets/seed/post-workspace.svg',
    minutesAgo: 290
  },
  {
    authorIndex: 6,
    content: 'Security checklist for every Node.js project: Helmet headers, strict CORS, bcrypt hashing, magic-byte file upload checks, and zero secrets in frontend JS. #security #webdev #nodejs',
    image: '',
    minutesAgo: 380
  },
  {
    authorIndex: 7,
    content: 'CSS custom properties make light and dark themes effortless to maintain. Define semantic tokens once and let every card, modal, and skeleton loader adapt automatically. #design #css #uidesign',
    image: '/assets/seed/post-ui.svg',
    minutesAgo: 460
  },
  {
    authorIndex: 8,
    content: 'Why do developers love clean chronological feeds? Because predictability builds trust. You open the app, catch up on people you follow, and move on with your day. #minimalism #product',
    image: '',
    minutesAgo: 550
  },
  {
    authorIndex: 9,
    content: 'Experimenting with lightweight client-side debouncing for real-time search. A 300ms delay cuts unnecessary API calls by over 75% while keeping typing snappy. #javascript #webdev #ai',
    image: '',
    minutesAgo: 640
  },
  {
    authorIndex: 0,
    content: 'Added skeleton loaders and optimistic-feeling UI updates for likes and bookmarks. Small responsiveness details make a massive difference in perceived speed. #uidesign #javascript',
    image: '',
    minutesAgo: 780
  },
  {
    authorIndex: 1,
    content: 'Color contrast check: subtle slate borders on crisp white surfaces create depth without heavy drop shadows. Less visual noise, more readable conversations. #design #minimalism',
    image: '',
    minutesAgo: 920
  },
  {
    authorIndex: 2,
    content: 'Moved our image upload pipeline to Multer memory buffers with Cloudinary streaming and a local disk fallback for offline development. Zero friction between local and production. #nodejs #backend',
    image: '/assets/seed/post-code.svg',
    minutesAgo: 1100
  },
  {
    authorIndex: 4,
    content: 'Friendly reminder: write integration tests for authorization boundaries, not just happy paths. Verify users cannot edit or delete someone else’s posts or comments! #testing #webdev #opensource',
    image: '',
    minutesAgo: 1280
  },
  {
    authorIndex: 5,
    content: 'Day 14 of building in public: shipped profile cover uploads and follower modals today. Huge thanks to everyone testing and sharing feedback! #buildinpublic #webdev',
    image: '/assets/seed/post-workspace.svg',
    minutesAgo: 1450
  },
  {
    authorIndex: 6,
    content: 'Always register static Express routes like /feed and /explore before dynamic /:id routes—otherwise Express tries to cast "explore" as an ObjectId. Classic gotcha worth remembering. #nodejs #backend',
    image: '',
    minutesAgo: 1620
  },
  {
    authorIndex: 7,
    content: 'Mobile-first bottom navigation bars + floating action buttons make thumb-reach effortless on smaller screens. Desktop three-column layouts still shine on wide displays. #uidesign #css',
    image: '',
    minutesAgo: 1850
  },
  {
    authorIndex: 3,
    content: 'Warm amber skies and indigo silhouettes—still my favorite palette to grade landscape photos with. #photography #design',
    image: '/assets/seed/post-sunset.svg',
    minutesAgo: 2100
  },
  {
    authorIndex: 8,
    content: 'Good documentation is a feature. Clear API tables, setup steps, and realistic seed data turn any repository into a welcoming project. #opensource #buildinpublic',
    image: '',
    minutesAgo: 2400
  },
  {
    authorIndex: 9,
    content: 'Looking at engagement patterns across #webdev and #design communities—posts sharing concrete lessons and clean visuals consistently spark the best conversations. #ai #coding',
    image: '',
    minutesAgo: 2700
  }
];

async function seedDatabase({ clearExisting = true } = {}) {
  if (clearExisting) {
    await Promise.all([
      Notification.deleteMany({}),
      Bookmark.deleteMany({}),
      Follower.deleteMany({}),
      Like.deleteMany({}),
      Comment.deleteMany({}),
      Post.deleteMany({}),
      User.deleteMany({})
    ]);
  }

  const createdUsers = [];
  for (const userData of SAMPLE_USERS) {
    const user = await User.create({
      ...userData,
      password: DEMO_PASSWORD
    });
    createdUsers.push(user);
  }

  const now = Date.now();
  const createdPosts = [];
  for (const postData of SAMPLE_POSTS) {
    const createdAt = new Date(now - postData.minutesAgo * 60 * 1000);
    const post = await Post.create({
      authorId: createdUsers[postData.authorIndex]._id,
      content: postData.content,
      image: postData.image,
      hashtags: extractHashtags(postData.content),
      createdAt,
      updatedAt: createdAt
    });
    createdPosts.push(post);
  }

  // Follower relationships: Alex (0) follows Priya(1), Daniel(2), Elena(3), Marcus(4), Sofia(5)
  const followPairs = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 0], [1, 3], [1, 7], [1, 5],
    [2, 0], [2, 4], [2, 6],
    [3, 0], [3, 1], [3, 8],
    [4, 0], [4, 2], [4, 6], [4, 9],
    [5, 0], [5, 1], [5, 7],
    [6, 2], [6, 4],
    [7, 1], [7, 5],
    [8, 0], [8, 3],
    [9, 2], [9, 4]
  ];

  await Follower.insertMany(
    followPairs.map(([followerIdx, followingIdx]) => ({
      followerId: createdUsers[followerIdx]._id,
      followingId: createdUsers[followingIdx]._id
    }))
  );

  // Sample Likes
  const likePairs = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 0], [1, 3], [1, 5], [1, 7],
    [2, 0], [2, 1], [2, 4], [2, 8],
    [3, 0], [3, 4], [3, 6],
    [4, 0], [4, 2], [4, 6],
    [5, 0], [5, 1], [5, 7],
    [6, 0], [6, 2], [6, 4],
    [7, 1], [7, 5],
    [8, 0], [8, 3],
    [9, 0], [9, 2], [9, 4],
    [10, 1], [10, 2],
    [12, 0], [12, 6],
    [14, 0], [14, 1],
    [17, 1], [17, 8]
  ];

  await Like.insertMany(
    likePairs.map(([postIdx, userIdx]) => ({
      postId: createdPosts[postIdx]._id,
      userId: createdUsers[userIdx]._id
    }))
  );

  // Sample Comments
  const commentEntries = [
    [0, 1, 'The typography and spacing on the cards look super clean! Congrats on shipping.'],
    [0, 2, 'HTTP-only cookies + CSRF protection is the way to go. Nice architecture!'],
    [0, 4, 'Love seeing vanilla JS executed at this level of polish.'],
    [1, 0, 'Couldn’t agree more—8px rhythm keeps everything balanced across screen sizes.'],
    [1, 7, 'That preview mockup looks crisp! Saving this for inspiration.'],
    [2, 0, 'Gorgeous colors in this shot, Elena.'],
    [2, 8, 'Nothing beats golden hour after a long sprint.'],
    [3, 6, 'Compound unique indexes saved us from race-condition duplicates multiple times!'],
    [4, 0, 'Mentoring is the best way to solidify fundamentals too.'],
    [5, 1, 'Clean desk setup! Which theme palette are you using?'],
    [6, 2, 'Magic-byte validation on uploads is such an underrated security check.'],
    [7, 5, 'CSS variables really made dark mode effortless here.'],
    [9, 4, '300ms debounce hits the exact sweet spot between speed and efficiency.'],
    [10, 3, 'Those skeleton loaders feel super smooth on mobile too!'],
    [13, 6, 'Authorization tests catch the subtlest regressions early.'],
    [15, 0, 'Guilty of hitting that Express route order bug at least once!']
  ];

  await Comment.insertMany(
    commentEntries.map(([postIdx, userIdx, content], idx) => ({
      postId: createdPosts[postIdx]._id,
      userId: createdUsers[userIdx]._id,
      content,
      createdAt: new Date(now - (12 - (idx % 10)) * 60 * 1000)
    }))
  );

  // Sample Bookmarks for demo user Alex (0) and Priya (1)
  await Bookmark.insertMany([
    { userId: createdUsers[0]._id, postId: createdPosts[1]._id },
    { userId: createdUsers[0]._id, postId: createdPosts[3]._id },
    { userId: createdUsers[0]._id, postId: createdPosts[6]._id },
    { userId: createdUsers[1]._id, postId: createdPosts[0]._id },
    { userId: createdUsers[1]._id, postId: createdPosts[7]._id }
  ]);

  // Sample Notifications (especially for Alex so notifications badge & page look rich)
  const notificationEntries = [
    { recipientIdx: 0, senderIdx: 1, type: 'like', postIdx: 0, isRead: false, mins: 8 },
    { recipientIdx: 0, senderIdx: 1, type: 'comment', postIdx: 0, isRead: false, mins: 7 },
    { recipientIdx: 0, senderIdx: 2, type: 'comment', postIdx: 0, isRead: false, mins: 6 },
    { recipientIdx: 0, senderIdx: 5, type: 'follow', postIdx: null, isRead: false, mins: 14 },
    { recipientIdx: 0, senderIdx: 4, type: 'like', postIdx: 0, isRead: true, mins: 25 },
    { recipientIdx: 0, senderIdx: 8, type: 'follow', postIdx: null, isRead: true, mins: 50 },
    { recipientIdx: 1, senderIdx: 0, type: 'like', postIdx: 1, isRead: false, mins: 12 },
    { recipientIdx: 1, senderIdx: 0, type: 'comment', postIdx: 1, isRead: false, mins: 11 }
  ];

  await Notification.insertMany(
    notificationEntries.map((n) => ({
      recipientId: createdUsers[n.recipientIdx]._id,
      senderId: createdUsers[n.senderIdx]._id,
      type: n.type,
      postId: n.postIdx !== null ? createdPosts[n.postIdx]._id : null,
      isRead: n.isRead,
      createdAt: new Date(now - n.mins * 60 * 1000)
    }))
  );

  return {
    usersCount: createdUsers.length,
    postsCount: createdPosts.length,
    demoAccount: {
      email: SAMPLE_USERS[0].email,
      username: SAMPLE_USERS[0].username,
      password: DEMO_PASSWORD
    }
  };
}

module.exports = {
  seedDatabase,
  DEMO_PASSWORD
};
