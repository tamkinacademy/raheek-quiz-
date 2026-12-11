import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,doc,getDoc,getDocs,addDoc,query,where,orderBy,limit,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ====== admin.html এর মতো একই Firebase কনফিগ ======
const firebaseConfig = {
  apiKey: "AIzaSyAXEM0bVIGQ9PGWBRX1dCupCVjcEpQXwNg",
  authDomain: "sobarpathshala-b080a.firebaseapp.com",
  projectId: "sobarpathshala-b080a",
  storageBucket: "sobarpathshala-b080a.firebasestorage.app",
  messagingSenderId: "133222846688",
  appId: "1:133222846688:web:d98f954be222967e4f0085"
};
// ===================================================

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safe = u => /^https?:\/\//i.test(u || "") ? u : "#";
const SUBJECTS = ["বাংলা","ইংরেজি","গণিত","বিজ্ঞান","বাংলাদেশ ও বিশ্বপরিচয়","ধর্ম ও নৈতিক শিক্ষা","আইসিটি","অন্যান্য"];
const CLASSES = ["৫","৬","৭","৮"];
const SECTIONS = [["courses","কোর্স"],["important","গুরুত্বপূর্ণ প্রশ্ন"],["scholarship","বৃত্তি"],["suggestion","সাজেশন"],["animation","অ্যানিমেশনে বুঝুন"],["qbank","প্রশ্ন ব্যাংক"],["notes","নোট ও টেকনিক"],["freelancing","ফ্রিল্যান্সিং"],["design","প্রশ্নপত্র ডিজাইন"]];
const OPT = {
  format:[["mcq","এমসিকিউ"],["creative","সৃজনশীল (CQ)"],["short","সংক্ষিপ্ত (SQ)"]],
  exam:[["scholarship","বৃত্তি পরীক্ষা"],["annual","বার্ষিক পরীক্ষা"],["halfyearly","অর্ধবার্ষিক পরীক্ষা"]],
  paper:[["1","১ম পত্র"],["2","২য় পত্র"]],
  noteKind:[["note","নোট"],["technique","সহজ টেকনিক"]],
  skill:[["graphic","গ্রাফিক ডিজাইন"],["web","ওয়েব ডিজাইন"],["app","অ্যাপ বানানো"],["marketing","ডিজিটাল মার্কেটিং"],["video","ভিডিও এডিটিং"],["earnsite","ওয়েবসাইট বানিয়ে আয়"]]
};
const NAMES = Object.fromEntries(Object.values(OPT).flat());
const EXTRA = {courses:[], important:["format","exam"], scholarship:["format"], suggestion:["exam"], animation:["paper"], qbank:["format","paper"], notes:["noteKind"], freelancing:["skill"], design:[]};
const FNAME = {format:"সব ধরন", exam:"সব পরীক্ষা", paper:"সব পত্র", noteKind:"নোট ও টেকনিক", skill:"সব দক্ষতা"};
const HINT = {courses:"ক্লাস অনুযায়ী কোর্স", important:"বার্ষিক ও অর্ধবার্ষিক পরীক্ষার জন্য গুরুত্বপূর্ণ এমসিকিউ, সৃজনশীল ও সংক্ষিপ্ত প্রশ্ন", scholarship:"৫ম ও ৮ম শ্রেণির বৃত্তি পরীক্ষার প্রস্তুতি", suggestion:"বৃত্তি, বার্ষিক ও অর্ধবার্ষিক পরীক্ষার সাজেশন", animation:"অ্যানিমেশনের সাহায্যে বুঝুন, ক্লাস ও বিষয় ধরে", qbank:"ক্লাস ও বিষয় অনুযায়ী প্রশ্ন, প্রশ্ন লিখেও খুঁজতে পারবেন", notes:"সহজ নোট ও মজার টেকনিক, ফ্রি ও পেইড", freelancing:"ঘরে বসে আয়ের দক্ষতা শিখুন", design:"পরীক্ষার প্রশ্নপত্র ডিজাইন"};
const secOf = c => c.section || (c.purpose === "scholarship" ? "scholarship" : c.purpose === "important" ? "important" : "notes");

let all = [], courses = [], me = null, bought = new Set(), pending = new Set(), cfg = {}, buying = null;
let sec = "courses";
function toast(t){const m=$("toast");m.textContent=t;m.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>m.hidden=true,3000)}

// ---------- বিভাগ ও ফিল্টার ----------
function buildNav(){
  $("nav").innerHTML = SECTIONS.map(([k,n]) => `<button class="n ${k===sec?"on":""}" data-s="${k}">${n}</button>`).join("");
  $("hint").textContent = HINT[sec] || "";
}
function buildFilters(){
  const opt = (v,l) => `<option value="${v}">${l}</option>`;
  let h = "";
  if(sec !== "freelancing"){
    h += `<select id="f_cls"><option value="">সব ক্লাস</option>${CLASSES.map(c => opt(c,"ক্লাস " + c)).join("")}</select>`;
    h += `<select id="f_sub"><option value="">সব বিষয়</option>${SUBJECTS.map(s => opt(s,s)).join("")}</select>`;
  }
  EXTRA[sec].forEach(k => { h += `<select id="f_${k}"><option value="">${FNAME[k]}</option>${OPT[k].map(([v,l]) => opt(v,l)).join("")}</select>`; });
  if(sec !== "courses" && sec !== "freelancing") h += `<select id="f_acc"><option value="">ফ্রি ও পেইড</option>${opt("free","ফ্রি")}${opt("paid","পেইড")}</select>`;
  $("filters").innerHTML = h;
}
$("nav").onclick = e => {
  const s = e.target.dataset.s; if(!s) return;
  sec = s; try{ history.replaceState(null, "", "#" + s); }catch(_){}
  buildNav(); buildFilters(); render();
};
$("filters").addEventListener("change", render);
$("q").addEventListener("input", render);

// ---------- কার্ড ----------
function contentCard(c){
  const paid = c.access === "paid";
  let act;
  if(!paid) act = !c.fileUrl ? "" : gateSec() > 0 ? `<button class="b" data-gate="${c.id}">খুলুন</button>` : `<a class="b" href="${esc(safe(c.fileUrl))}" target="_blank" rel="noopener">খুলুন</a>`;
  else if(bought.has(c.id)) act = `<button class="b" data-open="${c.id}">খুলুন</button>`;
  else if(pending.has(c.id)) act = `<button class="b off" disabled>যাচাই চলছে</button>`;
  else act = `<button class="b gold" data-buy="${c.id}">কিনুন ৳${esc(c.price)}</button>`;
  const extra = EXTRA[sec].map(k => c[k] && c[k] !== "none" ? `<span class="tag">${esc(NAMES[c[k]] || c[k])}</span>` : "").join("");
  return `<article class="card"><div class="tags"><span class="tag ${paid?"paid":""}">${paid?"পেইড":"ফ্রি"}</span><span class="tag">ক্লাস ${esc(c.classNo)}</span><span class="tag">${esc(c.subject)}</span>${extra}</div>
    <h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p>${act}</article>`;
}
function courseCard(c){
  let act;
  if(bought.has(c.id)) act = `<button class="b" data-open="${c.id}">কোর্সে ঢুকুন</button>`;
  else if(pending.has(c.id)) act = `<button class="b off" disabled>যাচাই চলছে</button>`;
  else act = `<button class="b gold" data-buy="${c.id}">ভর্তি হন ৳${esc(c.price)}</button>`;
  const fl = c.kind === "freelancing";
  const tags = (c.featured ? `<span class="tag best">সেরা কোর্স</span>` : "") + `<span class="tag paid">কোর্স</span>` +
    (fl ? (c.skill ? `<span class="tag">${esc(NAMES[c.skill] || c.skill)}</span>` : "") : `<span class="tag">ক্লাস ${esc(c.classNo)}</span><span class="tag">${c.allSubjects ? "সব বিষয়" : esc((c.subjects || []).join(", "))}</span>`);
  return `<article class="card ${c.featured ? "feat" : ""}">${c.coverImg ? `<img class="cover" src="${esc(safe(c.coverImg))}" alt="">` : ""}
    <div class="tags">${tags}</div><h3>${esc(c.name)}</h3><p>${esc(c.desc)}</p>
    ${c.routine || c.routineImg ? `<details><summary>রুটিন দেখুন</summary>${c.routine ? `<pre>${esc(c.routine)}</pre>` : ""}${c.routineImg ? `<img class="cover" src="${esc(safe(c.routineImg))}" alt="রুটিন">` : ""}</details>` : ""}
    ${act}</article>`;
}
function render(){
  const g = id => $(id) ? $(id).value : "";
  const q = $("q").value.trim().toLowerCase();
  let html = "", n = 0;
  if(sec === "courses" || sec === "freelancing"){
    const cls = g("f_cls"), sub = g("f_sub"), skill = g("f_skill");
    const list = courses.filter(c => (sec === "freelancing") === (c.kind === "freelancing") &&
      (!cls || c.classNo === cls) && (!sub || c.allSubjects || (c.subjects || []).includes(sub)) && (!skill || c.skill === skill) &&
      (!q || ((c.name || "") + " " + (c.desc || "")).toLowerCase().includes(q)));
    list.sort((a,b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    n = list.length; html = list.map(courseCard).join("");
  }else{
    const cls = g("f_cls"), sub = g("f_sub"), acc = g("f_acc");
    const list = all.filter(c => secOf(c) === sec && (!cls || c.classNo === cls) && (!sub || c.subject === sub) && (!acc || c.access === acc) &&
      EXTRA[sec].every(k => !g("f_" + k) || c[k] === g("f_" + k)) &&
      (!q || ((c.title || "") + " " + (c.desc || "")).toLowerCase().includes(q)));
    n = list.length; html = list.map(contentCard).join("");
  }
  $("count").textContent = n + "টি পাওয়া গেছে";
  $("cards").innerHTML = html || `<p class="empty">এখানে এখনো কিছু যোগ হয়নি, অথবা এই ফিল্টারে মেলেনি। অন্য ক্লাস বা বিষয় বেছে দেখুন, শিগগিরই আরও আসছে।</p>`;
}
// ---------- ফ্রি ফাইলের আগে সত্যিকারের কাউন্টডাউন ----------
const gateSec = () => { const g = cfg.gateSeconds; return (g === undefined || g === "") ? 10 : (Number(g) || 0); };
let gateTimer = null;
function openGate(id){
  const c = all.find(x => x.id === id); if(!c) return;
  const secs = gateSec(); clearInterval(gateTimer);
  if(secs <= 0){ window.open(safe(c.fileUrl), "_blank", "noopener"); return; }
  $("gTitle").textContent = c.title; $("gBtn").hidden = true; $("gBtn").href = safe(c.fileUrl); $("gWait").hidden = false;
  let left = secs; $("gNum").textContent = left; $("gBar").style.width = "0%"; $("gate").hidden = false;
  $("gate").scrollIntoView({behavior:"smooth", block:"center"});
  gateTimer = setInterval(() => {
    left--; $("gNum").textContent = Math.max(left, 0); $("gBar").style.width = ((secs - left) / secs * 100) + "%";
    if(left <= 0){ clearInterval(gateTimer); $("gWait").hidden = true; $("gBtn").hidden = false; }
  }, 1000);
}
$("gClose").onclick = () => { clearInterval(gateTimer); $("gate").hidden = true; };

function clickHandler(e){
  const gt = e.target.dataset.gate; if(gt){ openGate(gt); return; }
  const b = e.target.dataset.buy, o = e.target.dataset.open;
  if(b){
    const c = all.find(x => x.id === b) || courses.find(x => x.id === b);
    buying = {id:c.id, title:c.title || c.name, price:c.price};
    me ? openPay() : openAuth("কিনতে হলে আগে লগইন বা রেজিস্ট্রেশন করুন।");
  }
  if(o) openPaid(o);
}
$("cards").onclick = clickHandler;
async function openPaid(id){
  const w = window.open("", "_blank");
  try{
    const s = await getDoc(doc(db,"paid_files",id));
    if(!s.exists()) throw new Error("none");
    w.location.href = safe(s.data().url);
  }catch(err){ if(w) w.close(); toast("খোলা যায়নি। অনুমোদন হয়েছে কি না দেখুন।"); }
}

// ---------- লগইন ----------
function openAuth(msg){ $("aMsg").textContent = msg || ""; $("aErr").textContent = ""; $("authBox").hidden = false; }
$("loginBtn").onclick = () => me ? signOut(auth) : openAuth("");
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $(b.dataset.close).hidden = true);
const authMsg = c => ({"auth/invalid-credential":"ইমেইল বা পাসওয়ার্ড ভুল।","auth/wrong-password":"ইমেইল বা পাসওয়ার্ড ভুল।","auth/user-not-found":"এই ইমেইলে অ্যাকাউন্ট নেই।","auth/email-already-in-use":"এই ইমেইল আগেই ব্যবহার হয়েছে, লগইন করুন।","auth/weak-password":"পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।","auth/invalid-email":"ইমেইল সঠিক নয়।"}[c] || "আবার চেষ্টা করুন।");
async function authDo(fn){
  $("aErr").textContent = "";
  try{
    await fn(auth, $("aEm").value.trim(), $("aPw").value);
    me = auth.currentUser; $("authBox").hidden = true;
    if(buying) openPay();
  }catch(e){ $("aErr").textContent = authMsg(e.code); }
}
$("doLogin").onclick = () => authDo(signInWithEmailAndPassword);
$("doReg").onclick = () => authDo(createUserWithEmailAndPassword);
onAuthStateChanged(auth, u => { me = u; $("loginBtn").textContent = u ? "লগআউট" : "লগইন"; loadMine(); });

async function loadMine(){
  bought = new Set(); pending = new Set();
  if(me){
    try{
      const [p, r] = await Promise.all([
        getDocs(query(collection(db,"purchases"), where("uid","==",me.uid))),
        getDocs(query(collection(db,"payment_requests"), where("uid","==",me.uid)))
      ]);
      p.forEach(d => bought.add(d.data().contentId));
      r.forEach(d => { const x = d.data(); if(x.status === "pending") pending.add(x.contentId); });
    }catch(e){}
  }
  render();
}

// ---------- পেমেন্ট অনুরোধ ----------
function openPay(){
  $("payTitle").textContent = buying.title + " – ৳" + buying.price;
  $("payNums").innerHTML = (cfg.bkash ? `বিকাশ (সেন্ড মানি): <b>${esc(cfg.bkash)}</b><br>` : "") + (cfg.nagad ? `নগদ (সেন্ড মানি): <b>${esc(cfg.nagad)}</b>` : "") || "পেমেন্ট নম্বর শিগগিরই দেওয়া হবে।";
  $("payBox").hidden = false;
}
$("payForm").onsubmit = async e => {
  e.preventDefault();
  const v = id => $(id).value.trim();
  try{
    await addDoc(collection(db,"payment_requests"), {
      uid: me.uid, contentId: buying.id, contentTitle: buying.title,
      name: v("pName"), phone: v("pPhone"), method: v("pMethod"), trxId: v("pTrx"),
      status: "pending", createdAt: serverTimestamp()
    });
    pending.add(buying.id); $("payBox").hidden = true; $("payForm").reset(); render();
    toast("অনুরোধ পাঠানো হয়েছে। যাচাই হলে কনটেন্ট খুলে যাবে।");
  }catch(err){ toast("পাঠানো যায়নি, আবার চেষ্টা করুন।"); }
};

// ---------- বিজ্ঞাপন ----------
function showAd(slot, a){
  const box = $("ad-" + slot);
  if(!box || !a.on) return;
  box.innerHTML = "";
  if(a.img){
    const l = document.createElement("a");
    l.href = safe(a.link); l.target = "_blank"; l.rel = "noopener sponsored";
    const i = document.createElement("img"); i.src = safe(a.img); i.alt = "বিজ্ঞাপন";
    l.appendChild(i); box.appendChild(l);
  }
  if(a.code){
    // বিজ্ঞাপনের কোড আলাদা সুরক্ষিত ফ্রেমে চলে, যাতে সাইটের পেজ বা ইউজারের লগইনে হাত দিতে না পারে
    const f = document.createElement("iframe");
    // পরীক্ষা: ঠিকানার শেষে ?adtest=2 দিলে সুরক্ষা-বেড়া (sandbox) ছাড়া ফ্রেম চলে, তাতে বিজ্ঞাপন আসে কি না দেখার জন্য
    if(!/[?&]adtest=2/.test(location.search)) f.setAttribute("sandbox","allow-scripts allow-popups allow-popups-to-escape-sandbox");
    f.setAttribute("scrolling","no");
    f.style.cssText = "width:100%;border:0;display:block;height:" + (Number(a.height) || 260) + "px";
    const test = /[?&]adtest=[12]/.test(location.search);   // পরীক্ষার মোড: সাইটের ঠিকানার শেষে ?adtest=1 দিলে ফ্রেম লাল ডটেড দাগে দেখা যায়
    if(test) f.style.outline = "2px dashed red";
    f.srcdoc = '<!DOCTYPE html><html><body style="margin:0;text-align:center">' + (test ? '<div style="font:12px sans-serif;color:#b00;text-align:left">[adtest] ' + slot + '</div>' : '') + a.code + '</body></html>';
    box.appendChild(f);
  }
}

// ---------- সাইট সেটিংস ----------
function applySettings(){
  $("siteName").textContent = cfg.siteName || "সবার পাঠশালা";
  if(cfg.notice){ $("notice").textContent = cfg.notice; $("notice").hidden = false; }
  const links = [["whatsapp","হোয়াটসঅ্যাপ"],["facebook","ফেসবুক"],["youtube","ইউটিউব"]]
    .filter(([k]) => cfg[k]).map(([k,n]) => `<a href="${esc(k==="whatsapp" && !/^http/.test(cfg[k]) ? "https://wa.me/88" + cfg[k].replace(/\D/g,"") : safe(cfg[k]))}" target="_blank" rel="noopener">${n}</a>`);
  $("links").innerHTML = links.join(" · ");
}

// ---------- শুরু ----------
(async () => {
  const h = location.hash.slice(1); if(SECTIONS.some(([k]) => k === h)) sec = h;
  buildNav(); buildFilters();
  try{ const s = await getDoc(doc(db,"settings","site")); if(s.exists()){ cfg = s.data(); applySettings(); } }catch(e){}
  try{ const a = await getDocs(collection(db,"ads")); a.forEach(d => showAd(d.id, d.data())); }catch(e){}
  try{
    const s = await getDocs(query(collection(db,"contents"), orderBy("createdAt","desc"), limit(300)));
    all = s.docs.map(d => ({id:d.id, ...d.data()}));
  }catch(e){ $("cards").innerHTML = `<p class="empty">কনটেন্ট লোড হয়নি। পরে আবার চেষ্টা করুন।</p>`; return; }
  try{
    const c = await getDocs(query(collection(db,"courses"), orderBy("createdAt","desc"), limit(100)));
    courses = c.docs.map(d => ({id:d.id, ...d.data()}));
  }catch(e){}
  render();
})();
