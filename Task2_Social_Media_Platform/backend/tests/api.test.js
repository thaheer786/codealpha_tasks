process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-socialconnect-suite-123456';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const User = require('../models/User');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Like = require('../models/Like');
const Follower = require('../models/Follower');
const Notification = require('../models/Notification');
const Bookmark = require('../models/Bookmark');
const { seedDatabase } = require('../scripts/seedData');

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

function extractCsrfFromAgentCookies(setCookieHeaders = []) {
  for (const header of setCookieHeaders) {
    const match = header.match(/socialconnect_csrf=([^;]+)/);
    if (match) {
      return match[1];
    }
  }
  return '';
}

async function registerAgent(payload) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(payload);
  const csrfToken = extractCsrfFromAgentCookies(res.headers['set-cookie']);
  return { agent, res, csrfToken };
}

describe('SocialConnect Full-Stack REST API Suite', () => {
  let mongoServer;

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  after(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      Notification.deleteMany({}),
      Bookmark.deleteMany({}),
      Follower.deleteMany({}),
      Like.deleteMany({}),
      Comment.deleteMany({}),
      Post.deleteMany({}),
      User.deleteMany({})
    ]);
  });

  it('enforces registration validation, duplicate checks, login, and unauthorized access', async () => {
    // Unauthorized access check
    const unauthRes = await request(app).get('/api/auth/me');
    assert.equal(unauthRes.status, 401);

    const unauthFeed = await request(app).get('/api/posts/feed');
    assert.equal(unauthFeed.status, 401);

    // Weak password rejected
    const weakRes = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Test',
      username: 'alicetest',
      email: 'alice@example.com',
      password: 'short',
      confirmPassword: 'short'
    });
    assert.equal(weakRes.status, 400);

    // Valid registration
    const { agent: aliceAgent, res: regRes, csrfToken } = await registerAgent({
      fullName: 'Alice Test',
      username: 'alice_dev',
      email: 'alice@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.user.username, 'alice_dev');
    assert.equal(regRes.body.user.password, undefined);

    // Duplicate email rejected
    const dupEmail = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Two',
      username: 'alice_two',
      email: 'alice@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    assert.equal(dupEmail.status, 409);

    // Duplicate username rejected
    const dupUser = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Three',
      username: 'alice_dev',
      email: 'alice3@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    assert.equal(dupUser.status, 409);

    // Authenticated /me
    const meRes = await aliceAgent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.email, 'alice@example.com');

    // CSRF rejection when X-CSRF-Token is missing on authenticated session
    const missingCsrf = await aliceAgent.post('/api/posts').send({ content: 'Blocked CSRF' });
    assert.equal(missingCsrf.status, 403);

    // Logout
    const logoutRes = await aliceAgent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', csrfToken);
    assert.equal(logoutRes.status, 200);

    const afterLogout = await aliceAgent.get('/api/auth/me');
    assert.equal(afterLogout.status, 401);

    // Wrong password login rejected
    const badLogin = await request(app).post('/api/auth/login').send({
      identifier: 'alice_dev',
      password: 'WrongPassword1'
    });
    assert.equal(badLogin.status, 401);

    // Login using username
    const goodLogin = await request(app).post('/api/auth/login').send({
      identifier: 'alice_dev',
      password: 'Password123'
    });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.body.user.username, 'alice_dev');
  });

  it('supports profile editing, image uploads, and follow/unfollow workflows', async () => {
    const { agent: alice, res: aliceReg, csrfToken: aliceCsrf } = await registerAgent({
      fullName: 'Alice Mercer',
      username: 'alice_m',
      email: 'alicem@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    const { agent: bob, res: bobReg, csrfToken: bobCsrf } = await registerAgent({
      fullName: 'Bob Builder',
      username: 'bob_b',
      email: 'bob@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });

    const aliceId = aliceReg.body.user._id;
    const bobId = bobReg.body.user._id;

    // Profile update with bio, location, website, and avatar PNG upload
    const profileRes = await alice
      .patch('/api/users/profile')
      .set('X-CSRF-Token', aliceCsrf)
      .field('bio', 'Building SocialConnect!')
      .field('location', 'New York')
      .field('website', 'https://alice.dev')
      .attach('profilePicture', TINY_PNG, 'avatar.png');

    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.body.user.bio, 'Building SocialConnect!');
    assert.equal(profileRes.body.user.location, 'New York');
    assert.ok(profileRes.body.user.profilePicture.startsWith('/uploads/'));

    // Self-follow rejected
    const selfFollow = await alice
      .post(`/api/users/${aliceId}/follow`)
      .set('X-CSRF-Token', aliceCsrf);
    assert.equal(selfFollow.status, 400);

    // Bob follows Alice
    const followRes = await bob
      .post(`/api/users/${aliceId}/follow`)
      .set('X-CSRF-Token', bobCsrf);
    assert.equal(followRes.status, 201);
    assert.equal(followRes.body.followersCount, 1);

    // Duplicate follow rejected
    const dupFollow = await bob
      .post(`/api/users/${aliceId}/follow`)
      .set('X-CSRF-Token', bobCsrf);
    assert.equal(dupFollow.status, 409);

    // Followers & following lists
    const followersList = await bob.get(`/api/users/${aliceId}/followers`);
    assert.equal(followersList.status, 200);
    assert.equal(followersList.body.users.length, 1);
    assert.equal(followersList.body.users[0].username, 'bob_b');

    const followingList = await alice.get(`/api/users/${bobId}/following`);
    assert.equal(followingList.status, 200);
    assert.equal(followingList.body.users.length, 1);

    // Search users
    const searchRes = await bob.get('/api/users/search?q=alice');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.users.length, 1);

    // Unfollow
    const unfollowRes = await bob
      .delete(`/api/users/${aliceId}/follow`)
      .set('X-CSRF-Token', bobCsrf);
    assert.equal(unfollowRes.status, 200);
    assert.equal(unfollowRes.body.followersCount, 0);
  });

  it('handles posts, feed filtering, likes, comments, bookmarks, notifications, and ownership rules', async () => {
    const { agent: alice, res: aliceReg, csrfToken: aliceCsrf } = await registerAgent({
      fullName: 'Alice Author',
      username: 'alice_author',
      email: 'alicea@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    const { agent: bob, csrfToken: bobCsrf } = await registerAgent({
      fullName: 'Bob Reader',
      username: 'bob_reader',
      email: 'bobr@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });
    const { agent: carol, csrfToken: carolCsrf } = await registerAgent({
      fullName: 'Carol Stranger',
      username: 'carol_stranger',
      email: 'carol@example.com',
      password: 'Password123',
      confirmPassword: 'Password123'
    });

    const aliceId = aliceReg.body.user._id;

    // Bob follows Alice, Carol does not
    await bob.post(`/api/users/${aliceId}/follow`).set('X-CSRF-Token', bobCsrf);

    // Alice creates a post with image and hashtags
    const createPost = await alice
      .post('/api/posts')
      .set('X-CSRF-Token', aliceCsrf)
      .field('content', 'Hello #SocialConnect #WebDev!')
      .attach('image', TINY_PNG, 'post.png');
    assert.equal(createPost.status, 201);
    const postId = createPost.body.post._id;
    assert.deepEqual(createPost.body.post.hashtags, ['socialconnect', 'webdev']);

    // Carol creates a post
    const carolPost = await carol
      .post('/api/posts')
      .set('X-CSRF-Token', carolCsrf)
      .send({ content: 'Carol public post #explore' });
    assert.equal(carolPost.status, 201);

    // Bob's feed includes Alice's post, NOT Carol's post
    const bobFeed = await bob.get('/api/posts/feed');
    assert.equal(bobFeed.status, 200);
    assert.equal(bobFeed.body.posts.length, 1);
    assert.equal(bobFeed.body.posts[0]._id, postId);

    // Explore shows both and filters by hashtag
    const exploreFiltered = await bob.get('/api/posts/explore?hashtag=webdev');
    assert.equal(exploreFiltered.status, 200);
    assert.equal(exploreFiltered.body.posts.length, 1);

    // Bob cannot edit or delete Alice's post
    const bobEditPost = await bob
      .patch(`/api/posts/${postId}`)
      .set('X-CSRF-Token', bobCsrf)
      .send({ content: 'Hacked' });
    assert.equal(bobEditPost.status, 403);

    const bobDeletePost = await bob
      .delete(`/api/posts/${postId}`)
      .set('X-CSRF-Token', bobCsrf);
    assert.equal(bobDeletePost.status, 403);

    // Likes: Bob likes Alice's post, duplicate rejected, Alice self-like creates NO notification
    const likeRes = await bob.post(`/api/posts/${postId}/like`).set('X-CSRF-Token', bobCsrf);
    assert.equal(likeRes.status, 201);
    assert.equal(likeRes.body.likesCount, 1);

    const dupLike = await bob.post(`/api/posts/${postId}/like`).set('X-CSRF-Token', bobCsrf);
    assert.equal(dupLike.status, 409);

    const selfLike = await alice.post(`/api/posts/${postId}/like`).set('X-CSRF-Token', aliceCsrf);
    assert.equal(selfLike.status, 201);
    assert.equal(selfLike.body.likesCount, 2);

    const likesList = await bob.get(`/api/posts/${postId}/likes`);
    assert.equal(likesList.status, 200);
    assert.equal(likesList.body.users.length, 2);

    // Comments: empty rejected, Bob adds, edits, Alice cannot edit Bob's comment
    const emptyComment = await bob
      .post(`/api/posts/${postId}/comments`)
      .set('X-CSRF-Token', bobCsrf)
      .send({ content: '   ' });
    assert.equal(emptyComment.status, 400);

    const addComment = await bob
      .post(`/api/posts/${postId}/comments`)
      .set('X-CSRF-Token', bobCsrf)
      .send({ content: 'Great launch!' });
    assert.equal(addComment.status, 201);
    const commentId = addComment.body.comment._id;

    const aliceEditComment = await alice
      .patch(`/api/comments/${commentId}`)
      .set('X-CSRF-Token', aliceCsrf)
      .send({ content: 'Tampered' });
    assert.equal(aliceEditComment.status, 403);

    const bobEditComment = await bob
      .patch(`/api/comments/${commentId}`)
      .set('X-CSRF-Token', bobCsrf)
      .send({ content: 'Great launch, Alice!' });
    assert.equal(bobEditComment.status, 200);
    assert.equal(bobEditComment.body.comment.content, 'Great launch, Alice!');

    // Bookmarks
    const bookmarkRes = await bob
      .post(`/api/posts/${postId}/bookmark`)
      .set('X-CSRF-Token', bobCsrf);
    assert.equal(bookmarkRes.status, 201);

    const bookmarksList = await bob.get('/api/bookmarks');
    assert.equal(bookmarksList.status, 200);
    assert.equal(bookmarksList.body.posts.length, 1);

    await bob.delete(`/api/posts/${postId}/bookmark`).set('X-CSRF-Token', bobCsrf);
    const bookmarksAfter = await bob.get('/api/bookmarks');
    assert.equal(bookmarksAfter.body.posts.length, 0);

    // Notifications: Alice should have 3 unread (follow, like, comment from Bob), NO self-like notification
    const notifRes = await alice.get('/api/notifications');
    assert.equal(notifRes.status, 200);
    assert.equal(notifRes.body.unreadCount, 3);
    assert.equal(notifRes.body.notifications.length, 3);

    const firstNotifId = notifRes.body.notifications[0]._id;
    const markOne = await alice
      .patch(`/api/notifications/${firstNotifId}/read`)
      .set('X-CSRF-Token', aliceCsrf);
    assert.equal(markOne.status, 200);
    assert.equal(markOne.body.unreadCount, 2);

    const markAll = await alice
      .patch('/api/notifications/read-all')
      .set('X-CSRF-Token', aliceCsrf);
    assert.equal(markAll.status, 200);
    assert.equal(markAll.body.unreadCount, 0);

    // Owner updates & deletes post (cascade cleanup)
    const editPost = await alice
      .patch(`/api/posts/${postId}`)
      .set('X-CSRF-Token', aliceCsrf)
      .send({ content: 'Updated #SocialConnect post' });
    assert.equal(editPost.status, 200);
    assert.equal(editPost.body.post.content, 'Updated #SocialConnect post');

    const delComment = await bob
      .delete(`/api/comments/${commentId}`)
      .set('X-CSRF-Token', bobCsrf);
    assert.equal(delComment.status, 200);

    const delPost = await alice
      .delete(`/api/posts/${postId}`)
      .set('X-CSRF-Token', aliceCsrf);
    assert.equal(delPost.status, 200);

    const fetchDeleted = await bob.get(`/api/posts/${postId}`);
    assert.equal(fetchDeleted.status, 404);
  });

  it('seeds 10 sample users, 20 posts, comments, likes, follows, and notifications', async () => {
    const summary = await seedDatabase({ clearExisting: true });
    assert.equal(summary.usersCount, 10);
    assert.equal(summary.postsCount, 20);

    const [users, posts, comments, likes, follows, notifications] = await Promise.all([
      User.countDocuments(),
      Post.countDocuments(),
      Comment.countDocuments(),
      Like.countDocuments(),
      Follower.countDocuments(),
      Notification.countDocuments()
    ]);

    assert.equal(users, 10);
    assert.equal(posts, 20);
    assert.ok(comments > 0);
    assert.ok(likes > 0);
    assert.ok(follows > 0);
    assert.ok(notifications > 0);
  });

  it('serves all frontend HTML pages, stylesheets, ES6 modules, and vendor/seed assets', async () => {
    const pages = [
      '/',
      '/login.html',
      '/register.html',
      '/profile.html',
      '/explore.html',
      '/notifications.html',
      '/bookmarks.html',
      '/settings.html'
    ];
    for (const pagePath of pages) {
      const res = await request(app).get(pagePath);
      assert.equal(res.status, 200, `Expected 200 for ${pagePath}`);
      assert.match(res.text, /SocialConnect/);
    }

    const staticAssets = [
      '/css/style.css',
      '/css/responsive.css',
      '/css/auth.css',
      '/js/api.js',
      '/js/auth.js',
      '/js/feed.js',
      '/js/profile.js',
      '/js/posts.js',
      '/js/comments.js',
      '/js/notifications.js',
      '/js/theme.js',
      '/vendor/lucide/lucide.min.js',
      '/assets/logo.svg',
      '/assets/seed/avatar-1.svg',
      '/assets/seed/post-ui.svg',
      '/api/health'
    ];
    for (const assetPath of staticAssets) {
      const res = await request(app).get(assetPath);
      assert.equal(res.status, 200, `Expected 200 for ${assetPath}`);
    }
  });
});
