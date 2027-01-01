/* Which picture a word shows, and how it's framed. */
'use strict';

const BUNDLED = new Set(['apple', 'banana', 'bread', 'pizza', 'carrot', 'cheese', 'egg', 'grapes', 'strawberry', 'watermelon', 'broccoli', 'milk',
  'horse', 'cow', 'pig', 'sheep', 'dog', 'cat', 'duck', 'rabbit', 'fish', 'bird']);
const FB = new Set(["ball", "bath", "beans", "bed", "bike", "boat", "book", "bowl", "bridge", "brother", "brushing_teeth", "bus", "cafe", "car", "chair", "church", "clean", "closed", "cold", "cup", "daddy", "door", "drinking", "ears", "eating", "eyes", "feet", "ferry", "fire_engine", "hair", "hands", "hat", "home", "hot", "jacket", "ladder", "market", "mouth", "mummy", "nose", "pants", "peanuts", "peas", "plane", "plate", "playground", "pool", "reading", "rice_cracker", "roundabout", "running", "sandwich", "shoes", "sister", "sitting", "sleeping", "slide", "socks", "spoon", "toothbrush", "tractor", "train", "truck", "walk", "washing", "wet"]);
const bundledPic = label => label === 'chicken' ? 'img/chicken.svg' : label === 'frog' ? 'img/frog.svg'
  : BUNDLED.has(label) ? `img/${label}.png` : FB.has(label.replace(/ /g, '_')) ? `img/fb/${label.replace(/ /g, '_')}.png` : null;
// the ordered picture list for a ready-made word
function builtinSrcs(groupDef, label) {
  const item = groupDef.words.find(x => (Array.isArray(x) ? x[0] : x.l) === label);
  if (!item || groupDef.noPics) return null;                                            // no ready-made pictures (Bluey)
  if (!Array.isArray(item)) return [...(item.w || []), item.f].filter(Boolean);        // newer groups
  if (!groupDef.photos) return [item[2] || `img/${label}.png`];                        // drawn groups
  const web = (WEB_PICS[groupDef.id] || {})[label] || [];
  return [...web, commonsUrl(item[2]), groupDef.drawn ? null : bundledPic(label)].filter(Boolean);
}
const builtinPic = (groupDef, label) => (builtinSrcs(groupDef, label) || [null])[0];
const groupRecord = g => ({ id: g.id, name: g.name, question: g.question || '', praise: g.praise || '', nope: g.nope || '' });
function applyBuiltinPics(g, w) {
  const srcs = builtinSrcs(g, w.label); if (!srcs) return false;
  w.srcs = srcs; w.src = srcs[0];
  if (g.photos) w.fit = g.drawn ? 'contain' : 'cover';
  const item = g.words.find(x => (Array.isArray(x) ? x[0] : x.l) === w.label);
  if (Array.isArray(item) && g.photos) w.credit = { by: item[3], lic: item[4], file: decodeURIComponent(item[2].split('/').pop()) };
  return true;
}
async function seedGroupWords(g) {
  for (const [i, item] of g.words.entries()) {
    const label = Array.isArray(item) ? item[0] : item.l, emoji = Array.isArray(item) ? item[1] : item.e;
    const w = { id: uid(), label, emoji, image: null, audio: null, enabled: true, order: i, groupId: g.id };
    applyBuiltinPics(g, w);
    await put('words', w);
  }
}
const GROUPS_V = 6;   // bump when ready-made groups are added, so older installs get them too (6: the Bluey groups)
const builtinOrder = id => { const i = BUILTIN_GROUPS.findIndex(g => g.id === id); return i < 0 ? 999 : i; };
// pictures for a word, best first: own photo (Blob), then its list of picture addresses
const picList = w => [...(w.image ? [blobUrl('w' + w.id, w.image)] : []), ...(w.stored ? [blobUrl('s' + w.id, w.stored)] : []),
  ...(w.imported || []), ...(w.srcs || (w.src ? [w.src] : []))];
const picUrl = w => picList(w)[0] || null;
const noPicHTML = (w, px) => w.emoji ? `<span class="emoji" style="font-size:${px}px">${esc(w.emoji)}</span>`
  : `<span class="wordpic" style="font-size:${Math.max(16, Math.round(px * 0.32))}px">${esc(w.label)}</span>`;
// an <img> that moves on to the next picture if one fails to load, and finally to the emoji or the word
function picImg(w, cls, px) {
  const [u, ...rest] = picList(w);
  if (!u) return noPicHTML(w, px);
  return `<img class="${cls}" src="${esc(u)}" alt="" referrerpolicy="no-referrer" data-rest="${esc(JSON.stringify(rest))}" data-wid="${w.id}" data-px="${px}" onerror="picFailed(this)" onload="fitPic(this)">`;
}
/* framing: each picture can have an area that must stay in view, [x, y, w, h] as fractions of the picture.
   The picture is scaled so all of that area shows and centred on it; the rest of the square is filled with
   whatever is around it in the photo. No frame = the whole picture. Saved frames: w.frames[key], where key
   is the picture's address, or 'own' / 'stored' for photos kept in the app. Ready-made frames: FRAMES. */
const FRAMES = {"https://cdn.pixabay.com/photo/2015/11/12/17/20/tea-1040653_1280.jpg":[0.08,0.05,0.82,0.85],"https://myvision.org/wp-content/uploads/2022/04/baby-eyes-close-up.jpg":[0.1,0.25,0.85,0.45],"https://png.pngtree.com/png-clipart/20230930/original/pngtree-small-dark-red-apple-png-image_13024127.png":[0.1,0.08,0.75,0.86],"https://lirp-cdn.multiscreensite.com/29726fa2/dms3rep/multi/opt/1-1920w.jpg":[0.2,0.05,0.6,0.95],"https://babysparks.com/wp-content/uploads/2020/10/20466.jpg":[0.25,0.0,0.7,0.95],"https://png.pngtree.com/png-clipart/20231102/original/pngtree-blue-cup-closeup-photo-png-image_13490356.png":[0.1,0.12,0.85,0.85],"https://xihamontessori.com/wp-content/uploads/2024/02/playground-Vertical-Ladders.webp":[0.3,0,0.4,0.92],"https://ae01.alicdn.com/kf/HTB1EF4qeOCYBuNkSnaVq6AMsVXaM/HOBIBEAR-Sport-Children-Shoes-For-Boys-Sneakers-Kids-Casual-Shoes-Breathable-Mesh-Anti-Slippery-Running-Sneakers.jpg":[0.02,0.2,0.95,0.65],"https://png.pngtree.com/png-clipart/20240210/original/pngtree-red-car-side-view-compact-photo-png-image_14283208.png":[0.05,0.25,0.92,0.6],"https://cdn.pixabay.com/photo/2021/10/11/13/14/ice-6700617_1280.png":[0.1,0.08,0.78,0.85],"https://images.unsplash.com/photo-1694253601888-e6c373112aa4?fm=jpg&q=60&w=3000&auto=format&fit=crop":[0.12,0.05,0.85,0.93],"https://www.publicdomainpictures.net/pictures/610000/velka/banana-fruit-cutout-png-17168496053Dk.png":[0.1,0.05,0.8,0.92],"https://raisingchildren.net.au/__data/assets/image/0024/109590/Learning-to-drink-from-a-cup-wide.jpg":[0.1,0,0.85,1],"https://storables.com/wp-content/uploads/2023/09/what-is-an-extension-ladder-1695015045.jpg":[0.2,0.03,0.5,0.95],"https://i2-prod.hulldailymail.co.uk/incoming/article491245.ece/ALTERNATES/s1200c/1_boy-on-slide.jpg":[0.2,0.05,0.65,0.9],"https://media.rnztools.nz/rnz/image/upload/s--uyaw8wKn--/ar_16:10,c_fill,f_auto,g_auto,q_auto,w_1050/v1688937267/4L63GZZ_Weixin_Image_20230710091107_jpg?_a=BACCd2AD":[0.2,0.1,0.55,0.75],"https://i.etsystatic.com/68554907/r/il/e13e5e/8888887245/il_794xN.8888887245_gcbm.jpg":[0.2,0,0.65,0.85],"https://png.pngtree.com/background/20230527/original/pngtree-an-open-door-leading-to-a-dark-room-with-light-from-picture-image_2759411.jpg":[0.3,0.05,0.4,0.8],"https://www.citypng.com/public/uploads/preview/white-empty-plate-top-view-png-11665927391ns7zakmcty.png":[0.1,0.08,0.8,0.84],"https://data.ipic.ai/images/OrXL8qo0KmvYxEM_1724860898.png":[0.15,0.15,0.75,0.7],"https://i5.walmartimages.com/seo/Enyopro-Toddler-Swings-Baby-Jumper-2-in-1-Mental-Swing-Set-with-Safety-Bouncer-Seat-Outdoor-Indoor-Playground-for-3-12-Age_6ba7df2a-0cb3-44cf-b30f-f6664a7e68df.f74362f0a898fe62e4f9b12d45b56ed5.jpeg":[0.15,0.18,0.7,0.8],"https://soteria.co.nz/wp-content/uploads/2022/02/Toddler-Bed-Header.jpg":[0.05,0.15,0.88,0.8],"https://i1.wp.com/petpigworld.com/wp-content/uploads/2019/03/large-white.jpg?w=1080&ssl=1":[0.0,0.15,0.97,0.83],"https://www.smithbrosltd.co.uk/wp-content/uploads/2023/07/1683627914503.jpg":[0.08,0.08,0.7,0.88],"https://outdoorkidsworld.com/cdn/shop/products/SAND-OCTA-177-120216-06.jpg?v=1700048660":[0.03,0.35,0.94,0.52],"https://i5.walmartimages.com/seo/RoyalBaby-EZ-Kids-Bike-16-2-in-1-Balance-to-Pedal-with-Coaster-Brake-Kids-Bicycle-for-Ages-4-7-and-41-49-Height-Blue_ed50cfe0-e00f-47f6-b05f-844e78637b68.64a555c6c39b66f61545cc019429cb34.jpeg":[0.08,0.15,0.85,0.85],"https://freebie.photography/home/front_door.jpg":[0.03,0.18,0.94,0.8],"https://ae01.alicdn.com/kf/HTB14PFfVSzqK1RjSZFHq6z3CpXaG/5pairs-Lot-Unisex-Kids-Cotton-Socks-Baby-Breathable-Striped-Boys-Girls-Sock-Autumn-Winter-for-Toddler.jpg":[0.03,0.22,0.85,0.75],"https://images.pexels.com/photos/1073088/pexels-photo-1073088.jpeg?cs=srgb&dl=pexels-brett-sayles-1073088.jpg&fm=jpg":[0.5,0.05,0.3,0.92],"https://i5.walmartimages.com/seo/Unbreakable-Large-Cereal-Bowl-4-7-Inch-Plastic-Lightweight-Bowl-Dishwasher-and-Microwave-Safe-for-Cereal-Salad-Soup-Noodles_cf79d1c1-c778-44e9-afa7-27a4f71676af.c441b70e3708c40d3e8c1eba42de86a1.jpeg":[0.15,0.05,0.75,0.92],"https://lll.edu.au/wp-content/uploads/Milestones-Cranbrook-outdoor-toddler-sandpit-play-1-1-1024x683.jpg":[0.25,0,0.73,0.95],"https://images.stockcake.com/public/5/e/0/5e018264-36c2-40b3-b4e3-5657732ea04f_large/child-s-delicate-ear-stockcake.jpg":[0.25,0.15,0.45,0.65],"https://images.unsplash.com/photo-1552688230-8220c7063d70?q=80&w=1000&auto=format&fit=crop":[0.2,0.18,0.55,0.8],"https://rnz-ressh.cloudinary.com/image/upload/s--oIFNn0LK--/t_tohu-badge-facebook/v1624926928/4Q1U6S0_AUCKLAND_ELEC_TRAINS_sr_todd_train_1_5162":[0.35,0.42,0.65,0.45],"https://pics.craiyon.com/2023-10-18/55f3743cf48445509336ab40dd3283d0.webp":[0.05,0.15,0.88,0.72],"https://irp-cdn.multiscreensite.com/29726fa2/dms3rep/multi/Seesaw%2C+blue+yellow.jpg":[0.25,0.2,0.6,0.55],"https://fr.vihaad.com/wp-content/uploads/2025/12/peanut-butter-sandwich.jpg":[0.1,0.2,0.8,0.78],"https://i5.walmartimages.com/seo/3-Piece-Bedroom-Furniture-Set-Gizoon-Platform-Bed-Frame-with-Guardrails-White-Kids-Bedroom-Set-with-Bookcase-and-4-Drawers_8203dc0c-51d1-4343-a0e0-b0a2ce266c36.e167194ac2297f395572729eaff853ff.jpeg":[0,0.4,1,0.55],"https://cdn.pixabay.com/photo/2015/03/07/23/54/hand-663726_1280.jpg":[0.2,0.05,0.78,0.9],"https://i1.pickpik.com/photos/989/570/370/glass-water-napkin-sky-reflection-preview.jpg":[0.42,0.05,0.35,0.95],"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Orange_tabby_cat_sitting_on_fallen_leaves-Hisashi-01A.jpg/500px-Orange_tabby_cat_sitting_on_fallen_leaves-Hisashi-01A.jpg":[0.15,0.12,0.7,0.88],"https://images.stockcake.com/public/8/d/5/8d5e6600-eb3f-4b2f-bca3-db89a73ef665_large/luxurious-bubble-bath-stockcake.jpg":[0,0.25,1,0.75],"https://www.raepica.com/wp-content/uploads/2017/09/bare-feet.jpg":[0.15,0.3,0.7,0.65],"https://www.siasat.com/wp-content/uploads/2026/09/passenger-aircraft-in-flight-780x470.jpg":[0,0.15,0.95,0.5],"https://www.bedslutonchildrenshealth.nhs.uk/media/gftffdzk/child-in-tunnel.png":[0.2,0,0.6,0.46],"https://irp-cdn.multiscreensite.com/29726fa2/dms3rep/multi/Ability+roundabout+2m.jpg":[0.2,0.25,0.65,0.7],"https://png.pngtree.com/background/20230525/original/pngtree-empty-glass-with-drinking-water-picture-image_2725901.jpg":[0.33,0.15,0.35,0.75],"https://www.hello-products.com/cdn/shop/files/kidsbrushes.png?v=1744047911":[0.25,0,0.45,1],"https://i5.walmartimages.com/seo/Razzly-Toddler-Shirt-for-Kids-Solid-Color-Short-Sleeve-Shirt-Cotton-T-Shirts-for-Boys-Toddler-Athletic-Shirt-Boys-Summer-Clothes-Boys-Green-2-Years_eae63558-9135-459c-943a-37ffb64b12f4.5f21d981ec3648c9a2f0fcf386fbf315.jpeg":[0.1,0.12,0.8,0.8],"https://www.rehabmart.com/imagesfromrd/476~1.jpg":[0.05,0.05,0.65,0.95],"https://www.nwswb.edu/wp-content/uploads/2023/11/Monk-Pram-1-scaled.jpg":[0,0.15,0.95,0.6],"https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Male_mallard_duck_2.jpg/500px-Male_mallard_duck_2.jpg":[0.05,0.1,0.65,0.85],"https://post.healthline.com/wp-content/uploads/2020/08/boy_showing_belly-1200x628-facebook-1200x628.jpg":[0.2,0,0.6,1],"https://images.stockcake.com/public/e/0/6/e06c8bd9-2f54-40c0-8a39-db96ca39f8c8_large/joyful-rainy-play-stockcake.jpg":[0.15,0.08,0.7,0.88],"https://cdn.pixabay.com/photo/2026/11/26/19/15/erwinbosman-brown-hen-10589915_1280.jpg":[0.15,0.22,0.4,0.75],"https://images.stockcake.com/public/b/3/7/b3750604-da04-4ab8-8f02-b5c331001c68_large/muddy-hands-shown-stockcake.jpg":[0.1,0.4,0.8,0.55],"https://img1.wsimg.com/isteam/ip/a8a03cd4-3bf7-496f-b9f0-2a502763ed3b/IMG-20221104-WA0004.jpg/:/rs=w:600,cg:true,m":[0,0.25,1,0.7],"https://www.terracat.co.nz/_next/image?url=https:%2F%2Fimages.ctfassets.net%2Fjyactqse0jdt%2F1vDnyF92bNW5n5jGGPobA3%2F2ec6bd6933d7a61ba0c990d1f10437b2%2FCM20180705-74957-24200&w=3840&q=75":[0.25,0.15,0.6,0.55],"https://images.stockcake.com/public/1/f/f/1ff4a5b8-a222-4b64-9910-a606cc45cad9_large/toddler-enjoys-reading-stockcake.jpg":[0.35,0,0.6,0.95],"https://i5.walmartimages.com/seo/Wooden-Lounge-Chair-with-Solid-Wood-Armrests-and-Nubby-Upholstery-Modern-Minimalist-Accent-Chair-for-Living-Room_e5093809-578c-432d-b188-15c61ffa8ad1.d69073c7d9146daabbfe394c1087922b.jpeg":[0.15,0.35,0.6,0.55],"https://www.orthodontistwilmington.com/wp-content/uploads/2022/10/Fun-kid-brush-their-teeth.jpg":[0.1,0,0.75,1],"https://png.pngtree.com/png-clipart/20231003/original/pngtree-fresh-green-peas-in-bowl-isolated-top-view-png-image_13243946.png":[0.1,0.08,0.78,0.84],"https://littletikescommercial.com/wp-content/uploads/2020/09/s-crawl-tunnel-200041634.jpg":[0,0.2,0.95,0.65],"https://images.ctfassets.net/pjshm78m9jt4/4aNz5zHGZeaTsO9vwUK9qZ/2f19e8bf6bcf46caa64f1a0d1980a30f/2.67672453.jpg":[0.02,0.05,0.9,0.92],"https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Heimtier_004_2023_08_26.jpg/500px-Heimtier_004_2023_08_26.jpg":[0.25,0,0.75,0.85],"https://scentsyblog.com/wp-content/uploads/2021/04/handwashing-4-1024x683.jpg":[0.1,0.3,0.8,0.65],"https://mir-s3-cdn-cf.behance.net/project_modules/1400/fde8db184633689.65555614780f3.png":[0.08,0.05,0.85,0.9],"https://lirp.cdn-website.com/cadc0306/dms3rep/multi/opt/lasseter-0578_6r-tractor-1920w.JPG":[0.15,0.15,0.7,0.8],"https://png.pngtree.com/thumb_back/fw800/background/20250226/pngtree-a-vibrant-goldfish-swimming-gracefully-in-clear-glass-aquarium-image_16967627.jpg":[0.3,0.25,0.55,0.5],"https://www.times.co.nz/wp-content/uploads/2024/11/Auckland-ferry-Wanderer-scaled-e1732759270853.jpg":[0.2,0.2,0.75,0.6],"https://fancyhouse-design.com/wp-content/uploads/2024/08/A-contemporary-entryway-door-crafted-from-rich-mahogany-adds-a-sleek-touch-to-this-home.jpg":[0.25,0.25,0.55,0.65],"https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Erithacus_rubecula_with_cocked_head.jpg/500px-Erithacus_rubecula_with_cocked_head.jpg":[0.2,0.15,0.6,0.7],"https://www.bhg.com/thmb/O6xv_0V5N2DAg2qaIoGrkvhzuEY=/3000x0/filters:no_upscale():strip_icc()/BHG-New-Towel-Set_1_BZ5OZEk34cd9FNTc_HnLTD-544a4d275aa442bf8bc7b520fe528e20.jpg":[0.08,0.05,0.75,0.85]};
const frameKey = (w, src) => w && w.image && src === blobUrl('w' + w.id, w.image) ? 'own' : w && w.stored && src === blobUrl('s' + w.id, w.stored) ? 'stored' : src;
const frameFor = (w, src) => { const k = frameKey(w, src); return (w && w.frames && w.frames[k]) || FRAMES[k] || null; };
function placeFramed(img, rect, box) {
  const IW = img.naturalWidth, IH = img.naturalHeight; if (!IW || !IH) return;
  const [x, y, fw, fh] = rect || [0, 0, 1, 1];
  const m = 0.03, bw = box.w * (1 - 2 * m), bh = box.h * (1 - 2 * m);
  const k = Math.min(bw / (fw * IW), bh / (fh * IH));
  // centre on the frame, then slide (keeping the frame in view) to leave as little empty space as possible
  const place = (start, size, f0, f1, full) => {
    const lo = start + size * m - f0 * full * k, hi = start + size * (1 - m) - f1 * full * k;   // frame stays inside
    const cLo = start + size - full * k, cHi = start;                                          // picture covers the box
    let v = start + size / 2 - (f0 + f1) / 2 * full * k;
    const a = Math.max(lo, cLo), b = Math.min(hi, cHi);
    if (a <= b) v = Math.min(Math.max(v, a), b);
    else v = Math.min(Math.max(v, lo), hi);
    return v;
  };
  Object.assign(img.style, { width: IW * k + 'px', height: IH * k + 'px',
    left: place(box.x, box.w, x, x + fw, IW) + 'px', top: place(box.y, box.h, y, y + fh, IH) + 'px' });
  img.classList.add('framed');
}
function fitPic(img) {
  const host = img.parentElement; if (!host || host.classList.contains('gpics')) return;
  const w = words.find(x => x.id === img.dataset.wid);
  const src = img.getAttribute('src'), rect = frameFor(w, src);
  // the app's own drawings keep their padded look unless someone frames them
  if (!rect && /^img\//.test(src)) return;
  const label = host.querySelector('.tlabel');
  const hw = host.clientWidth, hh = host.clientHeight - (label ? label.offsetHeight : 0);
  if (!hw || hh <= 0) return;
  placeFramed(img, rect, { x: 0, y: 0, w: hw, h: hh });
}
function picFailed(img) {
  const rest = JSON.parse(img.dataset.rest || '[]');
  if (rest.length) { img.dataset.rest = JSON.stringify(rest.slice(1)); img.src = rest[0]; return; }
  const w = words.find(x => x.id === img.dataset.wid);
  img.outerHTML = w ? noPicHTML(w, +img.dataset.px || 60) : '';
}
function picHTML(w, emojiPx) {
  const own = !!(w.image || w.stored), cls = own || w.fit === 'cover' ? 'photo' : w.fit === 'contain' ? 'pic drawn' : 'pic';
  return picImg(w, cls, emojiPx);
}
