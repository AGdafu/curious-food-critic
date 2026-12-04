import { createFoodieStore } from './foodie-demo-store.js';

const sampleData = await (await fetch(new URL("./sample-data.json", import.meta.url))).json();
const store = createFoodieStore(undefined, sampleData);
let state = store.getState();
let view = 'home';
let category = '全部';
let sort = 'latest';
let query = '';
let activeReview = null;
let opener = null;
const categories = [['全部','✦'],['饭店','🍴'],['外卖','🛵'],['饮品','🧋'],['零食','🍿'],['好物','✨'],['实体店','🏠']];
const dimensions = [['price','价格'],['taste','口味'],['environment','环境'],['service','服务']];
const verdicts = ['💀 拉完了','😐 NPC','😋 人上人','👑 顶级','🔥 夯'];
const esc = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const average = review => (dimensions.reduce((sum,[key])=>sum+review.ratings[key],0)/4).toFixed(1);
const ownReviews = () => state.reviews.filter(review=>review.author === '体验访客');
const app = document.querySelector('#foodie-app');
app.innerHTML = `
  <div class="demo-notice" id="storage-notice"></div>
  <header class="foodie-header"><button class="foodie-brand" data-view="home">🔍 好奇测评所</button><button class="visitor-pill" data-view="me">体验访客 <span>↗</span></button></header>
  <main id="foodie-main"></main>
  <nav class="foodie-dock" aria-label="演示导航"><button data-view="home"><span>⌂</span>首页</button><button data-view="rank"><span>🏅</span>榜单</button><button class="dock-write" data-action="write"><span>＋</span>写测评</button><button data-view="me"><span>☺</span>我的</button></nav>
  <dialog class="foodie-dialog" id="review-dialog" aria-labelledby="review-title"></dialog>
  <dialog class="foodie-dialog" id="write-dialog" aria-labelledby="write-title"></dialog>
  <dialog class="foodie-confirm" id="reset-dialog" aria-labelledby="reset-title"><h2 id="reset-title">清空这次演示记录？</h2><p>只清除当前浏览器里的体验测评、评论和点赞，恢复初始示例。</p><div><button class="secondary" data-action="cancel-reset">保留记录</button><button class="primary" data-action="reset">清空并恢复示例</button></div></dialog>
  <div id="foodie-toast" role="status" aria-live="polite"></div>`;
const main = document.querySelector('#foodie-main');
const reviewDialog = document.querySelector('#review-dialog');
const writeDialog = document.querySelector('#write-dialog');
const resetDialog = document.querySelector('#reset-dialog');
let toastTimer;

function toast(text) {
  const element = document.querySelector('#foodie-toast');
  element.textContent = text;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>element.classList.remove('visible'),2800);
}

function refreshNotice() {
  document.querySelector('#storage-notice').innerHTML = state.persisted
    ? '<strong>精简体验版</strong><span>你的测评、评论和点赞仅保存在当前浏览器，不会发布到真实社区。</span>'
    : '<strong>精简体验版</strong><span>浏览器未允许保存，修改仅在当前页面有效；刷新或关闭后会丢失。</span>';
}

function scoreChips(review) {
  return dimensions.map(([key,label])=>`<span class="score-chip score-${review.ratings[key]}">${label} <b>${review.ratings[key]}</b><span class="sr-only">分，满分5分</span></span>`).join('');
}

function reviewImage(review) {
  return review.image ? `<img class="sample-photo" src="${esc(review.image)}" alt="${esc(review.restaurant)}的 AI 示意图" loading="lazy">` : '';
}

function reviewCard(review) {
  const isOwn = review.author === '体验访客';
  const emoji = categories.find(([name])=>name === review.category)?.[1] || '🍴';
  return `<article class="review-card">
    <div class="review-byline"><span class="avatar">${isOwn?'☺':'🍳'}</span><strong>${esc(review.author)}</strong><span class="record-label">${isOwn?'本机体验记录':'示例内容'}</span></div>
    <button class="review-open" data-action="review" data-id="${esc(review.id)}" aria-label="查看测评：${esc(review.title)}"><div class="restaurant-line"><div><span class="restaurant-category">${emoji} ${esc(review.category)}</span><h3>${esc(review.restaurant)}</h3></div><span class="overall-score">${average(review)}<small>/ 5</small></span></div>${reviewImage(review)}<h4>${esc(review.title)}</h4><p>${esc(review.body)}</p></button>
    <div class="score-chips">${scoreChips(review)}</div>
    <div class="review-tags">${review.tags.map(tag=>`<span># ${esc(tag)}</span>`).join('')}</div>
    <footer><button class="quiet-action ${review.liked?'is-liked':''}" data-action="like" data-id="${esc(review.id)}" aria-pressed="${review.liked}">♡ <span>${review.likes || '赞同'}</span></button><button class="quiet-action" data-action="review" data-id="${esc(review.id)}">评论 ${review.comments.length}</button><button class="read-action" data-action="review" data-id="${esc(review.id)}">展开测评 <span>↗</span></button></footer>
  </article>`;
}

function renderList() {
  const list = document.querySelector('#review-list');
  if (!list) return;
  let reviews = view === 'me' ? ownReviews() : [...state.reviews];
  if (view === 'home') reviews = reviews.filter(review=>(category === '全部'||review.category === category)&&`${review.restaurant} ${review.title} ${review.body} ${review.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const activeSort = view === 'rank'?'best':sort;
  reviews.sort((a,b)=>activeSort==='best'?average(b)-average(a):activeSort==='worst'?average(a)-average(b):activeSort==='discussed'?(b.comments.length+b.likes)-(a.comments.length+a.likes):b.createdAt.localeCompare(a.createdAt));
  list.innerHTML = reviews.length ? reviews.map(reviewCard).join('') : `<div class="empty-state"><span>🍽️</span><h3>${view==='me'?'写下你的第一份测评':'这里还没有测评'}</h3><p>${view==='me'?'试着给一顿饭打分，留下的记录会出现在这里。':'换个分类或关键词，或者自己写一份。'}</p><button class="primary" data-action="write">＋ 写测评</button></div>`;
  const count = document.querySelector('#result-count');
  if (count) count.textContent = `${reviews.length} 条`;
}

function render() {
  refreshNotice();
  document.querySelectorAll('.foodie-dock [data-view]').forEach(button=>button.setAttribute('aria-current',button.dataset.view===view?'page':'false'));
  if (view === 'home') {
    main.innerHTML = `<section class="foodie-hero"><div><p class="hero-kicker">好奇美食评论家</p><h1>好奇测评所 <span>🔍</span></h1><p>好不好吃，亲自尝过才知道。</p></div><span class="hero-stamp">边吃<br>边好奇</span></section>
    <p class="demo-scope">这是精简体验版，保留浏览、评分与评论。原版的拖动评分条及其他功能未完整还原。</p><div class="demo-stats"><span>📝 <b>${state.reviews.length}</b> 条示例与体验测评</span><span>☺ <b>${ownReviews().length}</b> 条我的记录</span><span>💬 <b>${state.reviews.reduce((n,r)=>n+r.comments.length,0)}</b> 条演示评论</span></div>
    <div class="feed-heading"><h2>最新测评 <small id="result-count"></small></h2><button class="primary" data-action="write">＋ 写测评</button></div>
    <div class="feed-tools"><div class="category-chips" aria-label="测评分类">${categories.map(([name,icon],index)=>`<button class="category-chip category-${index}" data-category="${name}" aria-pressed="${category===name}">${icon} ${name}</button>`).join('')}</div><label class="search-box"><span>⌕</span><input type="search" id="foodie-search" aria-label="搜索餐厅或测评" placeholder="搜索店名、口味、标签" value="${esc(query)}" /></label></div>
    <div class="sort-tabs" aria-label="测评排序">${[['latest','🆕 最新'],['discussed','🔥 热议'],['best','👑 高分'],['worst','💀 最拉']].map(([id,label])=>`<button data-sort="${id}" aria-pressed="${sort===id}">${label}</button>`).join('')}</div><div id="review-list" class="review-list"></div><p class="list-note">初始测评为虚构示例，用于演示功能。</p>`;
  } else if (view === 'rank') {
    main.innerHTML = `<section class="section-intro"><span>🏅</span><h1>这一口，几分？</h1><p>按照价格、口味、环境和服务的平均分排序。<br>这里包含示例与当前浏览器的体验记录。</p></section><div id="review-list" class="review-list"></div>`;
  } else {
    const count = ownReviews().length;
    main.innerHTML = `<section class="profile-hero"><span class="profile-avatar">☺</span><div><p class="hero-kicker">当前浏览器的个人空间</p><h1>体验访客</h1><p>你的每一口，都有自己的判断。</p></div></section><div class="profile-stats"><div><b>${count}</b><span>我的测评</span></div><div><b>${state.reviews.filter(r=>r.liked).length}</b><span>我的赞同</span></div><div><b>${state.reviews.reduce((n,r)=>n+r.comments.filter(c=>c.author==='体验访客').length,0)}</b><span>我的评论</span></div></div><section class="badge-shelf"><h2>我的体验徽章</h2><div><span class="badge ${count?'earned':''}">🍳 初尝鲜<small>${count?'写下了第一条测评':'写下第一条测评后点亮'}</small></span><span class="badge ${count>=3?'earned':''}">📝 认真吃饭<small>${count>=3?'留下了三条测评':'写下三条测评后点亮'}</small></span></div></section><div class="feed-heading"><h2>我的测评</h2><button class="primary" data-action="write">＋ 写测评</button></div><div id="review-list" class="review-list"></div><div class="local-data-note"><p>记录不会同步到其他设备，也不会被其他访客看到。清除浏览器数据后，这些记录也会清除。</p><button class="text-button" data-action="confirm-reset">清空体验记录</button></div>`;
  }
  renderList();
}

function openReview(id, trigger) {
  activeReview = id;
  opener = trigger || opener;
  const review = state.reviews.find(item=>item.id===id);
  reviewDialog.innerHTML = `<header class="dialog-header"><span>${review.author==='体验访客'?'本机体验记录':'示例测评'}</span><button class="close-button" data-action="close-review" aria-label="关闭测评">×</button></header><div class="review-detail"><span class="restaurant-category">${esc(review.category)} · ${esc(review.restaurant)}</span><h2 id="review-title">${esc(review.title)}</h2><p class="detail-author">${esc(review.author)} · ${review.author==='体验访客'?'仅保存在当前浏览器':'虚构内容，供体验使用'}</p><div class="detail-scores">${dimensions.map(([key,label])=>`<div><span>${label}</span><b>${review.ratings[key]}<small> / 5</small></b><i style="--score:${review.ratings[key]*20}%"></i></div>`).join('')}</div>${reviewImage(review)}<p class="review-body">${esc(review.body)}</p><div class="review-tags">${review.tags.map(tag=>`<span># ${esc(tag)}</span>`).join('')}</div><div class="detail-actions"><button class="secondary ${review.liked?'is-liked':''}" aria-pressed="${review.liked}" data-action="like" data-id="${esc(id)}">♡ ${review.liked?'已赞同':'赞同'} ${review.likes||''}</button><button class="primary" data-action="rate" data-id="${esc(id)}">我也来打分 ↗</button></div><section class="comments"><h3>评论 <span>${review.comments.length}</span></h3><div class="comment-list">${review.comments.length?review.comments.map(comment=>`<article><strong>${esc(comment.author)}</strong><p>${esc(comment.text)}</p></article>`).join(''):'<p class="comment-empty">还没有评论，聊聊你对这份测评的看法。</p>'}</div><form id="comment-form"><label for="comment-text">写一条评论</label><textarea id="comment-text" name="text" maxlength="500" required placeholder="只会出现在你的浏览器里…"></textarea><div class="form-bottom"><p class="form-error" role="alert"></p><button class="primary" type="submit">留下评论</button></div></form></section></div>`;
  if (!reviewDialog.open) reviewDialog.showModal();
}

function openWriter(existing) {
  if (reviewDialog.open) reviewDialog.close();
  writeDialog.innerHTML = `<header class="dialog-header"><span>写一份自己的测评</span><button class="close-button" data-action="close-write" aria-label="关闭写测评">×</button></header><form id="review-form"><h2 id="write-title">这次，吃得怎么样？</h2><p class="form-description">无需注册。测评只保存在当前浏览器。</p><div class="form-grid"><label>店名<input name="restaurant" maxlength="40" required value="${esc(existing?.restaurant||'')}" placeholder="这顿饭在哪里吃的？" /></label><label>类别<select name="category">${categories.slice(1).map(([name,icon])=>`<option value="${name}" ${existing?.category===name?'selected':''}>${icon} ${name}</option>`).join('')}</select></label></div><label>一句话评价<input name="title" maxlength="60" required placeholder="用一句话说说你的感受" /></label><fieldset class="rating-fields"><legend>四个角度，认真打分</legend>${dimensions.map(([key,label])=>`<fieldset><legend>${label}</legend><div class="rating-options">${verdicts.map((word,index)=>`<label><input type="radio" name="${key}" value="${index+1}" ${index===2?'checked':''} required /><span><b>${index+1}</b>${word}</span></label>`).join('')}</div></fieldset>`).join('')}</fieldset><label>展开说说<textarea name="body" maxlength="1200" required placeholder="哪里值得再来，哪里还可以改进？"></textarea></label><label>加几个标签 <small>选填，用逗号分隔</small><input name="tags" placeholder="比如：面条、性价比、会再来" maxlength="100" /></label><div class="form-bottom"><p class="form-error" role="alert"></p><button class="primary" type="submit">保存这份测评 ↗</button></div></form>`;
  writeDialog.showModal();
}

app.addEventListener('input', event=>{
  if (event.target.id === 'foodie-search') {query=event.target.value;renderList();}
});
app.addEventListener('click', event=>{
  const button = event.target.closest('button');
  if (!button) return;
  const {action,id} = button.dataset;
  if (button.dataset.view) {view=button.dataset.view;render();window.scrollTo({top:0,behavior:'instant'});return;}
  if (button.dataset.category) {category=button.dataset.category;document.querySelectorAll('[data-category]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.category===category));renderList();return;}
  if (button.dataset.sort) {sort=button.dataset.sort;document.querySelectorAll('[data-sort]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.sort===sort));renderList();return;}
  if (action === 'review') openReview(id,button);
  if (action === 'write') {opener=button;openWriter();}
  if (action === 'rate') openWriter(state.reviews.find(r=>r.id===id));
  if (action === 'like') {
    const dialogScroll = reviewDialog.scrollTop;
    const commentDraft = reviewDialog.querySelector('textarea')?.value || '';
    state=store.toggleLike(id);render();
    if(reviewDialog.open) {openReview(id);reviewDialog.querySelector('textarea').value=commentDraft;reviewDialog.scrollTop=dialogScroll;reviewDialog.querySelector('[data-action="like"]').focus({preventScroll:true});}
  }
  if (action === 'close-review') reviewDialog.close();
  if (action === 'close-write') writeDialog.close();
  if (action === 'confirm-reset') resetDialog.showModal();
  if (action === 'cancel-reset') resetDialog.close();
  if (action === 'reset') {state=store.reset();resetDialog.close();render();toast('已恢复初始示例');}
});
for (const dialog of [reviewDialog,writeDialog]) dialog.addEventListener('close',()=>{if(opener?.isConnected)opener.focus({preventScroll:true});});
app.addEventListener('submit', event=>{
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  try {
    if (form.id === 'review-form') {
      const ratings = Object.fromEntries(dimensions.map(([key])=>[key,Number(data.get(key))]));
      state=store.addReview({restaurant:data.get('restaurant'),title:data.get('title'),body:data.get('body'),category:data.get('category'),tags:String(data.get('tags')).split(/[,，、]/).map(t=>t.trim()).filter(Boolean),ratings});
      writeDialog.close();view='me';render();window.scrollTo({top:0,behavior:'instant'});toast(state.persisted?'已保存到当前浏览器':'已记录在本次临时体验中');
    } else if (form.id === 'comment-form') {
      const dialogScroll = reviewDialog.scrollTop;
      state=store.addComment(activeReview,data.get('text'));render();openReview(activeReview);reviewDialog.scrollTop=dialogScroll;reviewDialog.querySelector('textarea').focus({preventScroll:true});toast(state.persisted?'评论已保存在当前浏览器':'评论已保留在当前页面');
    }
  } catch (error) {form.querySelector('.form-error').textContent=error.message;}
});
render();
