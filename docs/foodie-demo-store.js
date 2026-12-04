const STORAGE_KEY = 'ag-foodie-demo-v1';
const VISITOR = '体验访客';
const RATING_FIELDS = ['price', 'taste', 'environment', 'service'];

function text(value, label, max) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`请填写${label}。`);
  const result = value.trim();
  if (result.length > max) throw new Error(`${label}最多 ${max} 个字。`);
  return result;
}

function reviewInput(input) {
  if (!input || typeof input !== 'object') throw new Error('请填写评价内容。');
  const tags = input.tags ?? [];
  if (!Array.isArray(tags) || tags.length > 6) throw new Error('标签最多添加 6 个。');
  const ratings = {};
  for (const field of RATING_FIELDS) {
    const raw = input.ratings?.[field];
    const value = typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
    if (!Number.isInteger(value) || value < 1 || value > 5) throw new Error('四项评分都请选择 1 到 5 分。');
    ratings[field] = value;
  }
  return {
    restaurant: text(input.restaurant, '餐厅名称', 40),
    title: text(input.title, '评价标题', 60),
    body: text(input.body, '评价正文', 1200),
    category: text(input.category, '分类', 24),
    tags: [...new Set(tags.map(tag => text(tag, '标签', 16)))],
    ratings,
  };
}

function seedState(samples) {
  // These are fictional examples for the local demo, not recovered historical data.
  const examples = samples.length ? [] : [
    {
      id: 'example-noodles', restaurant: '示例餐厅 · 巷口面馆', title: '一碗热面，也值得认真记录',
      body: '这是一条虚构示例：汤面清爽，面条有嚼劲。四项评分分别记录价格、口味、环境和服务，你也可以写下自己的体验。',
      category: '饭店', tags: ['虚构示例', '热汤面'],
      ratings: {price: 4, taste: 4, environment: 3, service: 4},
    },
    {
      id: 'example-kitchen', restaurant: '示例餐厅 · 小院厨房', title: '把一顿家常饭记下来',
      body: '这是一条虚构示例：小炒和米饭适合一起分享。试着点一个赞或留下评论，这些操作只会保存在你自己的浏览器里。',
      category: '饭店', tags: ['虚构示例', '家常小炒'],
      ratings: {price: 4, taste: 5, environment: 4, service: 4},
    },
    {
      id: 'example-dessert', restaurant: '示例餐厅 · 午后甜点屋', title: '甜度刚好的下午',
      body: '这是一条虚构示例：一份不太甜的蛋糕，配一杯热茶。这里的餐厅、评价与作者都是演示内容，不代表真实商家或用户。',
      category: '饮品', tags: ['虚构示例', '下午茶'],
      ratings: {price: 3, taste: 4, environment: 5, service: 4},
    },
  ];
  const labels = {restaurant: '饭店', takeout: '外卖', drink: '饮品', snacks: '零食', goods: '好物', venue: '实体店'};
  for (const sample of samples) {
    const [price, taste, environment = 3, service = 3] = sample.scores;
    examples.push({
      id: 'illustrated-' + sample.id, restaurant: sample.name, title: sample.title, body: sample.body,
      category: labels[sample.category], tags: ['虚构示例', 'AI 配图', sample.tag],
      ratings: {price, taste, environment, service}, image: './sample-images/' + sample.id + '.webp',
    });
  }
  return {
    reviews: examples.map(example => ({
      ...example, author: '示例编辑', createdAt: '2026-01-01T12:00:00.000Z',
      comments: [], liked: false, likes: 0,
    })),
    profile: {name: VISITOR},
  };
}

function storedState(raw) {
  const saved = JSON.parse(raw);
  if (!saved || !Array.isArray(saved.reviews) || saved.profile?.name !== VISITOR) throw new Error('无效的演示存档。');
  const reviewIds = new Set();
  const reviews = saved.reviews.map(review => {
    const id = text(review?.id, '评价编号', 80);
    if (reviewIds.has(id)) throw new Error('评价编号重复。');
    reviewIds.add(id);
    if (!Array.isArray(review.comments) || typeof review.liked !== 'boolean'
      || !Number.isSafeInteger(review.likes) || review.likes < Number(review.liked)
      || typeof review.createdAt !== 'string' || !Number.isFinite(Date.parse(review.createdAt))) throw new Error('无效的演示评价。');
    const commentIds = new Set();
    const comments = review.comments.map(comment => {
      const commentId = text(comment?.id, '评论编号', 80);
      if (commentIds.has(commentId) || typeof comment.createdAt !== 'string'
        || !Number.isFinite(Date.parse(comment.createdAt))) throw new Error('无效的演示评论。');
      commentIds.add(commentId);
      return {
        id: commentId, text: text(comment.text, '评论', 500),
        author: text(comment.author, '评论作者', 40), createdAt: new Date(comment.createdAt).toISOString(),
      };
    });
    return {
      ...reviewInput(review), id, author: text(review.author, '评价作者', 40),
      createdAt: new Date(review.createdAt).toISOString(), comments, liked: review.liked, likes: review.likes,
    };
  });
  return {reviews, profile: {name: VISITOR}};
}

export function createFoodieStore(storage, samples = []) {
  // Accessing localStorage itself can throw when the browser blocks storage.
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  let state = seedState(samples);
  let persisted = false;
  try {
    const saved = storage?.getItem(STORAGE_KEY);
    if (saved !== null && saved !== undefined) {
      const previous = storedState(saved);
      const byId = new Map(previous.reviews.map(review => [review.id, review]));
      for (const sample of state.reviews) {
        const existing = byId.get(sample.id);
        if (!existing) previous.reviews.push(sample);
        else if (sample.image) Object.assign(existing, {
          title: sample.title, body: sample.body, ratings: sample.ratings, image: sample.image,
        });
      }
      state = previous;
    }
  } catch {
    // Unreadable or invalid saved data starts a clean local demonstration.
  }

  function save() {
    persisted = false;
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
        persisted = true;
      } catch {
        // Keep the current in-memory session, and tell the UI it is not saved.
      }
    }
    return getState();
  }

  function getState() {
    return {...structuredClone(state), persisted};
  }

  function findReview(id) {
    const review = state.reviews.find(item => item.id === id);
    if (!review) throw new Error('这条评价不存在。');
    return review;
  }

  // Confirm an actual write before the UI reports that browser storage works.
  save();
  return {
    getState,
    addReview(input) {
      const fields = reviewInput(input);
      state.reviews.unshift({
        ...fields, id: `review-${crypto.randomUUID()}`, author: VISITOR,
        createdAt: new Date().toISOString(), comments: [], liked: false, likes: 0,
      });
      return save();
    },
    addComment(reviewId, value) {
      const review = findReview(reviewId);
      const content = text(value, '评论', 500);
      review.comments.push({id: `comment-${crypto.randomUUID()}`, text: content, author: VISITOR, createdAt: new Date().toISOString()});
      return save();
    },
    toggleLike(reviewId) {
      const review = findReview(reviewId);
      review.liked = !review.liked;
      review.likes += review.liked ? 1 : -1;
      return save();
    },
    reset() {
      state = seedState(samples);
      return save();
    },
  };
}
