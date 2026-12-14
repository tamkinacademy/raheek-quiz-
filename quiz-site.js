import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getFirestore,collection,doc,getDoc,getDocs,setDoc,query,orderBy,limit,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ====== Firebase কনফিগ (সবার পাঠশালার প্রজেক্টেই চলবে) ======
const firebaseConfig = {
  apiKey: "AIzaSyAXEM0bVIGQ9PGWBRX1dCupCVjcEpQXwNg",
  authDomain: "sobarpathshala-b080a.firebaseapp.com",
  projectId: "sobarpathshala-b080a",
  storageBucket: "sobarpathshala-b080a.firebasestorage.app",
  messagingSenderId: "133222846688",
  appId: "1:133222846688:web:d98f954be222967e4f0085"
};
// ============================================================

const db = getFirestore(initializeApp(firebaseConfig));
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safe = u => /^https?:\/\//i.test(u || "") ? u : "#";
const BN = "০১২৩৪৫৬৭৮৯";
const toEn = s => String(s).replace(/[০-৯]/g, d => BN.indexOf(d));
const bn = n => String(n).replace(/\d/g, d => BN[d]);
const CATS = [["daily","দৈনিক কুইজ"],["weekly","সাপ্তাহিক কুইজ"],["monthly","মাসিক কুইজ"],["other","অন্যান্য প্রতিযোগিতা"]];
const CN = Object.fromEntries(CATS);

let quizzes = [], winners = [], cfg = {}, tab = "daily", shownW = 15;
const pick = {};
function toast(t){const m=$("toast");m.textContent=t;m.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>m.hidden=true,3500)}
const done = id => { try{ return localStorage.getItem("rq_" + id) === "1"; }catch(e){ return false; } };
const markDone = id => { try{ localStorage.setItem("rq_" + id, "1"); }catch(e){} };
const dt = t => { try{ return t && t.toDate ? t.toDate().toLocaleDateString("bn-BD") : ""; }catch(e){ return ""; } };

// ---------- ট্যাব ----------
function tabs(){
  $("tabs").innerHTML = [...CATS, ["winners","বিজয়ীরা"]].map(([k,n]) =>
    `<button class="tab ${k===tab?"on":""}" data-t="${k}">${n}</button>`).join("");
}
$("tabs").onclick = e => { const t = e.target.dataset.t; if(t){ tab = t; render(); } };

// ---------- কুইজ কার্ড ----------
function quizCard(q){
  const entered = done(q.id), open = !!q.active;
  const wins = winners.filter(w => w.quizId === q.id);
  const opts = (q.options || []).map((o,i) => {
    const right = q.resulted && q.correctIndex === i ? " right" : "";
    const tag = open && !entered ? "button" : "div";
    return `<${tag} class="opt${right}" data-q="${q.id}" data-i="${i}"><i>${bn(i+1)}</i>${esc(o)}</${tag}>`;
  }).join("");
  let foot = "";
  if(open && !entered){
    foot = `<div class="form">
      <input class="nm" placeholder="আপনার নাম" maxlength="60" autocomplete="name">
      <input class="ph" placeholder="মোবাইল নম্বর (01XXXXXXXXX)" inputmode="numeric" maxlength="14" autocomplete="tel">
      <button class="btn" data-submit="${q.id}">অংশগ্রহণ করুন</button>
      <div class="msg"></div>
      <div class="priv">আপনার নম্বর শুধু বিজয়ীর সাথে যোগাযোগের জন্য ব্যবহার হবে, প্রকাশ করা হবে না।</div></div>`;
  }else if(open && entered){
    foot = `<div class="ok">আপনি এই কুইজে অংশগ্রহণ করেছেন। ${esc(q.resultInfo ? "ফলাফল: " + q.resultInfo : "")}</div>`;
  }else if(!q.resulted){
    foot = `<div class="wait">অংশগ্রহণ বন্ধ হয়েছে। ফলাফলের অপেক্ষায় থাকুন।</div>`;
  }
  if(q.resulted){
    foot += `<div class="res"><b>সঠিক উত্তর:</b> ${esc((q.options||[])[q.correctIndex] ?? "")}</div>` +
      (wins.length ? `<div class="wins"><b>বিজয়ী:</b>` + wins.map(w => `<div>${esc(w.name)} <span>${esc(w.phoneMasked)}</span></div>`).join("") + `</div>` : "");
  }
  return `<article class="card" data-card="${q.id}">
    <div class="tags"><span class="tag">${CN[q.category] || ""}</span>${q.active ? '<span class="tag live">চলছে</span>' : ''}<span class="tag d">${dt(q.createdAt)}</span></div>
    <h3>${esc(q.title)}</h3>
    <div class="qbox">${esc(q.question)}</div>
    <div class="opts">${opts}</div>
    ${q.prize ? `<div class="prize">পুরস্কার: ${esc(q.prize)}</div>` : ""}
    ${q.resultInfo && open && !entered ? `<div class="info">ফলাফল: ${esc(q.resultInfo)}</div>` : ""}
    ${foot}</article>`;
}

// ---------- বিজয়ীদের তালিকা ----------
function winnersView(){
  const groups = [], idx = {};
  winners.forEach(w => {
    if(!(w.quizId in idx)){ idx[w.quizId] = groups.length; groups.push({title:w.quizTitle, cat:w.category, at:w.drawnAt, prize:w.prize, list:[]}); }
    groups[idx[w.quizId]].list.push(w);
  });
  if(!groups.length) return `<p class="empty">এখনো কোনো বিজয়ী ঘোষণা হয়নি।</p>`;
  const shown = groups.slice(0, shownW);
  return shown.map(g => `<article class="card"><div class="tags"><span class="tag">${CN[g.cat] || ""}</span><span class="tag d">${dt(g.at)}</span></div>
    <h3>${esc(g.title)}</h3>${g.prize ? `<div class="prize">পুরস্কার: ${esc(g.prize)}</div>` : ""}
    <div class="wins">${g.list.map(w => `<div>${esc(w.name)} <span>${esc(w.phoneMasked)}</span></div>`).join("")}</div></article>`).join("") +
    (groups.length > shownW ? `<button class="btn more" id="more">আরও দেখুন</button>` : "");
}

function render(){
  tabs();
  if(tab === "winners"){ $("view").innerHTML = winnersView(); const m = $("more"); if(m) m.onclick = () => { shownW += 15; render(); }; return; }
  const list = quizzes.filter(q => q.category === tab);
  const open = list.filter(q => q.active), old = list.filter(q => !q.active);
  let h = "";
  if(!list.length) h = `<p class="empty">এই ক্যাটাগরিতে এখনো কোনো কুইজ নেই। শিগগিরই আসছে, আমাদের পেজ ফলো করে থাকুন।</p>`;
  if(open.length) h += `<h2 class="sec">চলমান</h2>` + open.map(quizCard).join("");
  if(old.length) h += `<h2 class="sec">আগের কুইজ</h2>` + old.map(quizCard).join("");
  $("view").innerHTML = h;
}

// ---------- ক্লিক ----------
$("view").addEventListener("click", e => {
  const opt = e.target.closest(".opt");
  if(opt && opt.tagName === "BUTTON"){
    const q = opt.dataset.q; pick[q] = Number(opt.dataset.i);
    opt.parentNode.querySelectorAll(".opt").forEach(x => x.classList.toggle("sel", x === opt));
    return;
  }
  const s = e.target.dataset.submit;
  if(s) submit(s, e.target.closest(".card"), e.target);
});

async function submit(id, card, btn){
  const name = card.querySelector(".nm").value.trim();
  const phone = toEn(card.querySelector(".ph").value.trim()).replace(/[\s-]/g, "");
  const msg = card.querySelector(".msg");
  msg.textContent = "";
  if(pick[id] === undefined){ msg.textContent = "আগে একটা উত্তর বেছে নিন।"; return; }
  if(name.length < 2){ msg.textContent = "আপনার নাম লিখুন।"; return; }
  if(!/^01\d{9}$/.test(phone)){ msg.textContent = "সঠিক মোবাইল নম্বর দিন, যেমন 01XXXXXXXXX।"; return; }
  btn.disabled = true;
  try{
    await setDoc(doc(db, "rq_entries", id + "_" + phone), {quizId:id, name, phone, choice:pick[id], createdAt:serverTimestamp()});
    markDone(id); render(); toast("অংশগ্রহণ সম্পন্ন হয়েছে। শুভকামনা!");
  }catch(err){
    msg.textContent = err.code === "permission-denied" ? "এই নম্বর দিয়ে আগেই অংশ নেওয়া হয়েছে, অথবা কুইজটি বন্ধ হয়ে গেছে।" : "জমা হয়নি, আবার চেষ্টা করুন।";
    btn.disabled = false;
  }
}

// ---------- সেটিংস ----------
function applySettings(){
  if(cfg.siteName) $("siteName").textContent = cfg.siteName;
  if(cfg.notice){ $("notice").textContent = cfg.notice; $("notice").hidden = false; }
  if(cfg.heroImg){
    $("hero").innerHTML = `<a href="${esc(safe(cfg.heroLink))}" target="_blank" rel="noopener"><img src="${esc(safe(cfg.heroImg))}" alt=""></a>`;
    $("hero").hidden = false;
  }
  const links = [];
  if(cfg.pageUrl) links.push(`<a class="btn small" href="${esc(safe(cfg.pageUrl))}" target="_blank" rel="noopener">পেজ ফলো করুন</a>`);
  if(cfg.whatsapp){
    const w = /^http/.test(cfg.whatsapp) ? cfg.whatsapp : "https://wa.me/88" + String(cfg.whatsapp).replace(/\D/g, "");
    links.push(`<a href="${esc(safe(w))}" target="_blank" rel="noopener">হোয়াটসঅ্যাপ</a>`);
  }
  $("links").innerHTML = links.join(" ");
  if(cfg.rules){ $("rules").textContent = cfg.rules; $("rulesBox").hidden = false; }
}

// ---------- শুরু ----------
(async () => {
  try{ const s = await getDoc(doc(db, "rq_settings", "site")); if(s.exists()){ cfg = s.data(); applySettings(); } }catch(e){}
  try{
    const q = await getDocs(query(collection(db, "rq_quizzes"), orderBy("createdAt", "desc"), limit(200)));
    quizzes = q.docs.map(d => ({id:d.id, ...d.data()}));
  }catch(e){ $("view").innerHTML = `<p class="empty">কুইজ লোড হয়নি। পরে আবার চেষ্টা করুন।</p>`; return; }
  try{
    const w = await getDocs(query(collection(db, "rq_winners"), orderBy("drawnAt", "desc"), limit(500)));
    winners = w.docs.map(d => ({id:d.id, ...d.data()}));
  }catch(e){}
  // প্রথমে যে ক্যাটাগরিতে চলমান কুইজ আছে সেটা দেখান
  const first = CATS.find(([k]) => quizzes.some(q => q.category === k && q.active));
  if(first) tab = first[0];
  render();
})();
