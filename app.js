const app=document.querySelector('#app'), title=document.querySelector('#pageTitle'), action=document.querySelector('#pageAction'), modal=document.querySelector('#modal'), csvInput=document.querySelector('#csvInput');
const STORE='climbtracker.pwa.v1';
const GOOGLE_CLIENT_ID='1069011973327-6dkngvo8od1aoold8msd9kvu4la4soi4.apps.googleusercontent.com';
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
const DRIVE_BACKUP_NAME='Climbtracker_Backup.csv';
let googleTokenClient=null,googleRestoreTokenClient=null;
const defaults={climbs:[],logs:[],gyms:[],crags:[],workouts:[],calorieGoal:0};
let state=load(),tab='log',logType='Boulder',projectsType='Boulder',statsType='Boulder',statsSportStyle=null,statsSetting=null,statsGradeMin=null,statsGradeMax=null,statsGym=null,statsIncline=null,statsHold=null,statsMove=null,statsRange=null,statsMonthlyPct=false,calorieEntryDate=dayStart(),bodyChartRange=7,statsFiltersOpen=false;
const inclines=['Slab','Vertical','Overhang','Roof','Chimney'];
const holds=['Jug','Crimp','Sloper','Pinch','Pocket','Volume','Crack','Arete'];
const moves=['Cross','Gaston','Campus','Throw','Lockoff','Heel Hook','Toe Hook','Drop Knee','High Foot','Kneebar','Bat-Hang','Dyno','Paddle','Step-Up','Lache','Coordo','Press','Mantle','Balance','Fist Jam','Hand Jam'];
const boulder=Array.from({length:18},(_,i)=>String(i));
const sport=[];for(let n=5;n<=9;n++) sport.push(String(n));for(let n=10;n<=15;n++) for(const l of ['a','b','c','d']) sport.push(`${n}${l}`);
const sportStyles=['Lead','Top Rope'];
function load(){try{return {...defaults,...JSON.parse(localStorage.getItem(STORE)||'{}')}}catch{return structuredClone(defaults)}}
function save(){localStorage.setItem(STORE,JSON.stringify(state));render()}
function esc(s=''){return String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
function isCrag(name){const n=String(name||'').trim().toLowerCase();return !!n&&state.crags.some(g=>g.toLowerCase()===n)}
function isOutdoor(c){return isCrag(c.gym)}
function uid(){return Date.now()*1000+Math.floor(Math.random()*1000)}
function dayStart(d=new Date()){return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()}
function ymd(ts){return new Date(ts).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}
function displayGrade(c){return c.type==='Boulder'?`V${c.grade}`:`5.${c.grade}`}
function gradeScore(g){const n=parseInt(String(g).match(/\d+/)?.[0]||0),last=String(g).slice(-1);return n*10+({a:1,b:2,c:3,d:4}[last]||0)}
function getHardest(arr){return arr.length?[...arr].sort((a,b)=>gradeScore(b.grade)-gradeScore(a.grade))[0]:null}
function closeModal(){modal.close();modal.innerHTML=''}
function openModal(name,body,onReady,opts={}){const head=opts.screen?`<div class="modal-head screen-head"><div class="wordmark"><img class="wordmark-mark" src="assets/logo.png" alt="" width="30" height="30"><span class="wordmark-text">Climbtracker</span></div><button type="button" class="close-btn" aria-label="Close" onclick="closeModal()"></button></div>`:`<div class="modal-head"><h3>${esc(name)}</h3><button type="button" class="close-btn" aria-label="Close" onclick="closeModal()"></button></div>`;modal.innerHTML=`${head}<div class="modal-body">${opts.screen?`<h2 class="screen-title">${esc(name)}</h2>`:''}${body}</div>`;const prev=document.activeElement;if(prev&&prev!==document.body&&!prev.matches(':focus-visible'))prev.blur();modal.showModal();onReady?.()}
function setTab(next){tab=next;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));render()}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
const MAIN_TABS=['log','projects','stats','train','body'];
let swipeStart=null,tabAnimating=false,swipeSurface=null;
function swipeBlockedTarget(target){return !!target.closest('dialog,input,select,textarea,button,a,.grade-wheel,.attempt-stepper,.swipe-delete-row,.grade-range-slider,.chart-point-group')}
function getSwipeSurface(){return app.querySelector(':scope > .stack')||app.firstElementChild}
function clearSurfaceMotion(surface=swipeSurface){if(surface){surface.style.transition='';surface.style.transform='';surface.style.willChange='';surface.style.pointerEvents=''}swipeSurface=null}
function springSurfaceHome(surface){if(!surface)return;surface.style.transition='transform 180ms cubic-bezier(.22,.8,.32,1)';surface.style.transform='translate3d(0,0,0)';setTimeout(()=>clearSurfaceMotion(surface),190)}
function slideToTab(next,direction,surface){if(tabAnimating||!surface)return;tabAnimating=true;surface.style.pointerEvents='none';surface.style.transition='transform 170ms cubic-bezier(.4,0,.8,.6)';surface.style.transform=`translate3d(${direction<0?'-105vw':'105vw'},0,0)`;setTimeout(()=>{clearSurfaceMotion(surface);setTab(next);const incoming=getSwipeSurface();if(!incoming){tabAnimating=false;return}incoming.style.transition='none';incoming.style.willChange='transform';incoming.style.transform=`translate3d(${direction<0?'105vw':'-105vw'},0,0)`;requestAnimationFrame(()=>requestAnimationFrame(()=>{incoming.style.transition='transform 210ms cubic-bezier(.18,.82,.24,1)';incoming.style.transform='translate3d(0,0,0)';setTimeout(()=>{clearSurfaceMotion(incoming);tabAnimating=false},220)}))},175)}
document.addEventListener('pointerdown',e=>{if(tabAnimating||e.pointerType!=='touch'||modal.open||swipeBlockedTarget(e.target))return;if(e.clientX<20||e.clientX>window.innerWidth-20)return;const surface=getSwipeSurface();if(!surface)return;swipeSurface=surface;swipeStart={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),mode:null,surface}},{passive:true});
document.addEventListener('pointermove',e=>{if(!swipeStart||e.pointerId!==swipeStart.id)return;const s=swipeStart,dx=e.clientX-s.x,dy=e.clientY-s.y;if(!s.mode&&Math.max(Math.abs(dx),Math.abs(dy))>6)s.mode=Math.abs(dx)>Math.abs(dy)*1.1?'horizontal':'vertical';if(s.mode==='vertical'){clearSurfaceMotion(s.surface);swipeStart=null;return}if(s.mode!=='horizontal')return;e.preventDefault();const i=MAIN_TABS.indexOf(tab),blocked=(dx>0&&i===0)||(dx<0&&i===MAIN_TABS.length-1),drag=blocked?dx*.22:dx;s.surface.style.transition='none';s.surface.style.willChange='transform';s.surface.style.transform=`translate3d(${drag}px,0,0)`},{passive:false});
document.addEventListener('pointerup',e=>{if(!swipeStart||e.pointerId!==swipeStart.id)return;const s=swipeStart;swipeStart=null;if(s.mode!=='horizontal'){clearSurfaceMotion(s.surface);return}const dx=e.clientX-s.x,dt=Math.max(1,performance.now()-s.time),velocity=Math.abs(dx)/dt,i=MAIN_TABS.indexOf(tab),direction=dx<0?-1:1,nextIndex=i+(direction<0?1:-1),canMove=nextIndex>=0&&nextIndex<MAIN_TABS.length,commit=canMove&&(Math.abs(dx)>window.innerWidth*.14||velocity>.45);if(commit)slideToTab(MAIN_TABS[nextIndex],direction,s.surface);else springSurfaceHome(s.surface)},{passive:true});
document.addEventListener('pointercancel',e=>{if(!swipeStart||e.pointerId!==swipeStart.id)return;const s=swipeStart;swipeStart=null;springSurfaceHome(s.surface)},{passive:true});

function makeStatBarChart(items, options = {}) {
  if (!items || !items.length) return '<div class="chart-empty">No data yet</div>';

  const max = Math.max(...items.map(x => x.value), 1);
  return `
    <div class="stat-bar-chart" role="img" aria-label="${esc(options.ariaLabel || 'Bar chart')}">
      ${items.map(item => `
        <div class="stat-bar-row">
          <div class="stat-bar-label">${esc(item.label)}</div>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:${Math.max(4, (item.value / max) * 100)}%"></div>
          </div>
          <div class="stat-bar-value">${item.value}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function pieColor(index) {
  const colors = [
    '#c95235', '#697f66', '#e0a36f', '#3b4936',
    '#ff987b', '#a9b79c', '#8a3a24', '#d9c9a3',
    '#50584a', '#f1ccbc', '#7a9174', '#b9a98a',
    '#6f2a1a', '#c9d1bb'
  ];
  return colors[index % colors.length];
}

function makeStatPieChart(items, options = {}) {
  if (!items || !items.length) return '<div class="chart-empty">No data yet</div>';

  const total = items.reduce((s, x) => s + x.value, 0) || 1;
  let acc = 0;
  const stops = items.map((item, i) => {
    const start = (acc / total) * 100;
    acc += item.value;
    const end = (acc / total) * 100;
    return `${pieColor(i)} ${start}% ${end}%`;
  }).join(', ');

  return `
    <div class="stat-pie-layout">
      <div class="stat-pie" style="background:conic-gradient(${stops})" role="img" aria-label="${esc(options.ariaLabel || 'Pie chart')}">
        <div class="stat-pie-hole">
          <strong>${total}</strong>
          <span>${esc(options.centerLabel || 'Total')}</span>
        </div>
      </div>
      <div class="stat-pie-legend">
        ${items.map((item, i) => `
          <div class="stat-pie-legend-row">
            <span class="stat-pie-dot" style="background:${pieColor(i)}"></span>
            <span class="stat-pie-name">${esc(item.label)}</span>
            <span class="stat-pie-count">${item.value}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function countSingleField(climbs, field) {
  const map = new Map();
  climbs.forEach(c => {
    const v = (c[field] || '').trim();
    if (!v) return;
    map.set(v, (map.get(v) || 0) + 1);
  });
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a,b) => b.value - a.value || a.label.localeCompare(b.label));
}

function countMultiField(climbs, field) {
  const map = new Map();
  climbs.forEach(c => {
    let vals = c[field];
    if (!vals) return;
    if (!Array.isArray(vals)) {
      vals = String(vals).split(/[|,;]/).map(s => s.trim()).filter(Boolean);
    }
    vals.forEach(v => map.set(v, (map.get(v) || 0) + 1));
  });
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a,b) => b.value - a.value || a.label.localeCompare(b.label));
}


function render(){if(tab==='log'){title.textContent='Your climb log';renderLog()}if(tab==='projects'){title.textContent='Active projects';renderProjects()}if(tab==='stats'){title.textContent='Climbing stats';renderStats()}if(tab==='train'){title.textContent='Training';renderTrain();requestAnimationFrame(bindBodyChartPoints)}if(tab==='body'){title.textContent='Body';renderBody();requestAnimationFrame(bindBodyChartPoints)}}
// Per-day attempt history. c.attempts stays the all-time total; c.attemptLog=[{d:dayStartTs,n}] splits it by session.
// Climbs saved before this existed have no log: a send counts as one session on its send day, and a project's attempts are untracked.
function attemptLog(c){return Array.isArray(c.attemptLog)?c.attemptLog:c.isProject?[]:[{d:dayStart(new Date(c.date)),n:c.attempts||1}]}
function logTotal(log){return log.reduce((s,e)=>s+e.n,0)}
function untrackedAttempts(c){return Math.max(0,(c.attempts||0)-logTotal(attemptLog(c)))}
function dayAttempts(c,day){return attemptLog(c).find(e=>e.d===day)?.n||0}
function sendDay(c){return c.isProject?null:dayStart(new Date(c.date))}
function sessionCount(c){return attemptLog(c).filter(e=>e.n>0).length}
function setDayAttempts(c,day,n){const untracked=untrackedAttempts(c),log=attemptLog(c).filter(e=>e.d!==day).map(e=>({...e}));if(n>0){const prev=attemptLog(c).find(e=>e.d===day);log.push({d:day,n,t:prev?.t??(day===dayStart()?Date.now():day+12*3600000)})}log.sort((a,b)=>a.d-b.d);c.attemptLog=log;c.attempts=untracked+logTotal(log)}
function lastActivity(c){const log=attemptLog(c);return Math.max(c.date,log.length?log[log.length-1].d:0)}
// When an entry happened within its day, for ordering a session: a send uses its send time; a try uses its day's first attempt (t), else the climb's creation time if that was the same day, else midday.
function entryTime(c,e,sent){return sent?c.date:e.t??(dayStart(new Date(c.date))===e.d?c.date:e.d+12*3600000)}
function sessionEntries(type){const out=[];state.climbs.filter(c=>c.type===type).forEach(c=>{const sd=sendDay(c),log=attemptLog(c);log.forEach(e=>{if(e.n>0||e.d===sd)out.push({c,day:e.d,n:e.n,sent:e.d===sd,at:entryTime(c,e,e.d===sd)})});if(sd!=null&&!log.some(e=>e.d===sd))out.push({c,day:sd,n:0,sent:true,at:c.date})});return out}
function sessionGroups(type=logType){const map=new Map();sessionEntries(type).forEach(en=>{const gym=(en.c.gym||'No Gym').trim()||'No Gym',k=`${en.day}|||${gym.toLowerCase()}`;if(!map.has(k))map.set(k,{date:en.day,gym,entries:[]});map.get(k).entries.push(en)});return [...map.values()].map(s=>{const entries=[...s.entries].sort((a,b)=>b.at-a.at),sends=entries.filter(e=>e.sent);return {...s,climbs:sends.map(e=>e.c),entries,tries:entries.length-sends.length}}).sort((a,b)=>b.date-a.date||a.gym.localeCompare(b.gym))}
// Removing a project from the Projects tab keeps its session history: it stays unsent (isProject) but is marked dropped so it leaves the list.
function removeProject(id){const c=state.climbs.find(x=>x.id===id);if(!c)return;if(sessionCount(c)>0)c.dropped=true;else state.climbs=state.climbs.filter(x=>x.id!==id);save()}
function deleteSessionEntry(id,day){const c=state.climbs.find(x=>x.id===id);if(!c)return;const remaining=attemptLog(c).filter(e=>e.d!==day&&e.n>0),wasSendDay=sendDay(c)===day;if(!remaining.length&&!(untrackedAttempts(c)>0&&(c.isProject||wasSendDay))){state.climbs=state.climbs.filter(x=>x.id!==id);save();return}setDayAttempts(c,day,0);if(wasSendDay){c.isProject=true;c.isFlash=false}save()}
function logSummaryBanner(){const completed=state.climbs.filter(c=>!c.isProject&&c.type===logType),hard=getHardest(completed),today=dayStart(),todayClimbs=completed.filter(c=>dayStart(new Date(c.date))===today),todayHard=getHardest(todayClimbs);return `<div class="log-summary"><div class="summary-label"><img src="assets/boulder-marker.svg" alt="" width="6" height="6"><span>${logType}</span></div><div class="milestones"><div class="milestone"><strong>${completed.length}</strong><small>Total climbs</small></div><div class="milestone peak"><strong>${hard?displayGrade(hard):'—'}</strong><small>Hardest grade</small></div></div>${todayClimbs.length?`<div class="log-today"><div class="log-today-label">Today</div><div><strong>${todayClimbs.length}</strong><small> climb${todayClimbs.length===1?'':'s'}</small></div><div><small>Hardest </small><strong class="accent">${todayHard?displayGrade(todayHard):'—'}</strong></div></div>`:''}</div>`}
function renderLog(){const groups=sessionGroups(),wasOpen=new Set([...app.querySelectorAll('.session-card[open][data-session-key]')].map(el=>el.dataset.sessionKey));app.innerHTML=`<div class="stack"><div class="segmented log-type-tabs"><button onclick="logType='Boulder';renderLog()" class="${logType==='Boulder'?'active':''}">Boulder</button><button onclick="logType='Sport';renderLog()" class="${logType==='Sport'?'active':''}">Sport</button></div>${logSummaryBanner()}${groups.length?`<div class="section-heading">Recent sessions</div><div class="session-list">${groups.map(sessionCard).join('')}</div>`:`<div class="empty">No ${logType.toLowerCase()} climbs yet. Tap + to log your first climb.</div>`}</div><button class="fab" aria-label="Log a climb" onclick="showClimbForm(null,false,'${logType}')"><img src="assets/plus.svg" alt="" width="24" height="24"></button>`;app.querySelectorAll('.session-card[data-session-key]').forEach(el=>{if(wasOpen.has(el.dataset.sessionKey))el.open=true});setupClimbSwipeDelete()}
function sessionCard(session,index=0){const {date,gym,climbs:cs,entries,tries}=session,hard=getHardest(cs),d=new Date(date),month=d.toLocaleDateString('en-US',{month:'short'}).toUpperCase(),day=String(d.getDate()).padStart(2,'0');return `<details class="session-card${date===dayStart()?' latest':''}" data-session-key="${esc(`${logType}:${date}:${gym.toLowerCase()}`)}"><summary class="session-summary"><div class="date-stamp"><span>${month}</span><b>${day}</b></div><div class="session-info"><strong>${esc(gym)}</strong><span>${d.getFullYear()} · ${cs.length} climb${cs.length===1?'':'s'}${tries?` · ${tries} tried`:''}</span></div><span class="hardest-pill">${hard?displayGrade(hard):'—'}</span><span class="session-chevron" aria-hidden="true"></span></summary><div class="session-climbs">${entries.map(climbRow).join('')}</div></details>`}
function plural(n,word){return `${n} ${word}${n===1?'':'s'}`}
function shortDate(ts){return new Date(ts).toLocaleDateString(undefined,{month:'short',day:'numeric'})}
// An active project's row in today's session can take more attempts (+1 Attempt) and be marked sent (swipe right), as on the Projects tab.
function climbRow(en){const {c,day,n,sent}=en,live=!sent&&c.isProject&&!c.dropped&&day===dayStart();const outdoorTag=isOutdoor(c)?'<span class="pill">Outdoor</span> ':'';const sportStyleTag=c.type==='Sport'&&c.sportStyle?`<span class="pill">${esc(c.sportStyle)}</span> `:'';let detail;if(!sent){detail=`${c.isProject?`<span class="pill tried-pill">${c.dropped?'Not sent':'Project'}</span>`:`<span class="pill sent-later-pill">Sent ${esc(shortDate(sendDay(c)))}</span>`} <span class="entry-attempts">${plural(n,'attempt')}</span>`}else if(sessionCount(c)>1||untrackedAttempts(c)>0){const k=sessionCount(c);detail=`${n} on send day · ${c.attempts} total · ${k}${untrackedAttempts(c)?'+':''} session${k===1&&!untrackedAttempts(c)?'':'s'}`}else detail=c.isFlash?'<span class="flash">Flash! ✨</span>':plural(c.attempts,'attempt');return `<div class="swipe-delete-row" data-climb-id="${c.id}" data-day="${day}">${live?`<button class="swipe-send-action" type="button" aria-label="Mark ${displayGrade(c)} project as sent">Sent</button>`:''}<button class="swipe-delete-action" type="button" aria-label="Delete ${displayGrade(c)} ${sent?'climb':'attempt'}">Delete</button><div class="climb-row clickable swipe-delete-content${sent?'':' tried'}"><div class="row"><div class="grade">${displayGrade(c)}</div><div style="flex:1;min-width:0"><strong>${esc(c.gym||c.type)}</strong><div class="muted">${outdoorTag}${sportStyleTag}${c.incline?esc(c.incline)+' · ':''}${detail}</div></div>${live?`<button type="button" class="btn secondary log-attempt-btn" aria-label="Add an attempt" onclick="projectAttempt(${c.id})">+1</button>`:''}<span>›</span></div></div></div>`}
function setupClimbSwipeDelete(){let openRow=null;const closeRow=(row,animate=true)=>{if(!row)return;const content=row.querySelector('.swipe-delete-content');content.style.transition=animate?'transform 180ms cubic-bezier(.22,.8,.32,1)':'none';content.style.transform='translate3d(0,0,0)';row.classList.remove('delete-open','send-open');if(openRow===row)openRow=null};document.querySelectorAll('.swipe-delete-row').forEach(row=>{const content=row.querySelector('.swipe-delete-content'),del=row.querySelector('.swipe-delete-action'),send=row.querySelector('.swipe-send-action');let start=null;content.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;if(e.pointerType==='mouse'&&e.button!==0)return;if(openRow&&openRow!==row)closeRow(openRow);start={id:e.pointerId,x:e.clientX,y:e.clientY,base:row.classList.contains('delete-open')?-86:row.classList.contains('send-open')?86:0,mode:null};content.style.transition='none';try{content.setPointerCapture(e.pointerId)}catch(_){}});content.addEventListener('pointermove',e=>{if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(!start.mode&&Math.max(Math.abs(dx),Math.abs(dy))>8)start.mode=Math.abs(dx)>Math.abs(dy)*1.15?'horizontal':'vertical';if(start.mode==='vertical'){content.style.transition='';start=null;return}if(start.mode!=='horizontal')return;e.preventDefault();const x=Math.max(-100,Math.min(send?100:0,start.base+dx));content.style.transform=`translate3d(${x}px,0,0)`});const finish=e=>{if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x,dy=e.clientY-start.y,mode=start.mode,base=start.base,wasOpen=base!==0;start=null;if(mode==='horizontal'){const pos=base+dx,toDelete=pos<(base<0?-52:-42),toSend=!!send&&pos>(base>0?52:42);content.style.transition='transform 180ms cubic-bezier(.22,.8,.32,1)';content.style.transform=`translate3d(${toDelete?-86:toSend?86:0}px,0,0)`;row.classList.toggle('delete-open',toDelete);row.classList.toggle('send-open',toSend);openRow=toDelete||toSend?row:null;return}content.style.transition='';const tapDistance=Math.hypot(dx,dy);if(tapDistance>8)return;if(wasOpen){closeRow(row);return}showClimbForm(Number(row.dataset.climbId),false,null,row.dataset.day?Number(row.dataset.day):null)};content.addEventListener('pointerup',finish);content.addEventListener('pointercancel',e=>{if(start&&e.pointerId===start.id){start=null;closeRow(row)}});if(send)send.addEventListener('pointerdown',e=>{e.stopPropagation();sendProject(Number(row.dataset.climbId))});del.addEventListener('pointerdown',e=>{e.stopPropagation();const id=Number(row.dataset.climbId);if(row.dataset.day){deleteSessionEntry(id,Number(row.dataset.day));return}if(row.classList.contains('project-swipe-row')){removeProject(id);return}state.climbs=state.climbs.filter(c=>c.id!==id);save()})});document.addEventListener('pointerdown',e=>{if(openRow&&!e.target.closest('.swipe-delete-row'))closeRow(openRow)},{once:true})}
function gradeLabel(type,grade){return type==='Boulder'?`V${grade}`:`5.${grade}`}
function rememberedGrade(type){const key=`climbtracker.lastGrade.${type}`;const saved=localStorage.getItem(key),grades=type==='Boulder'?boulder:sport;if(saved&&grades.includes(saved))return saved;const recent=[...state.climbs].filter(c=>c.type===type).sort((a,b)=>b.date-a.date)[0];return recent&&grades.includes(recent.grade)?recent.grade:grades[0]}
function rememberGrade(type,grade){localStorage.setItem(`climbtracker.lastGrade.${type}`,grade)}
function rememberedSportStyle(){const saved=localStorage.getItem('climbtracker.lastSportStyle');if(sportStyles.includes(saved))return saved;const recent=[...state.climbs].filter(c=>c.type==='Sport'&&sportStyles.includes(c.sportStyle)).sort((a,b)=>b.date-a.date)[0];return recent?.sportStyle||sportStyles[0]}
function rememberSportStyle(style){localStorage.setItem('climbtracker.lastSportStyle',style)}
function gradeWheelMarkup(type,selected){const grades=type==='Boulder'?boulder:sport;return `<div class="grade-wheel-wrap"><div class="grade-wheel-selection" aria-hidden="true"></div><div id="gradeWheel" class="grade-wheel" role="listbox" aria-label="Grade">${grades.map(g=>`<button type="button" class="grade-wheel-item" data-grade="${g}" role="option" aria-selected="${g===selected?'true':'false'}">${gradeLabel(type,g)}</button>`).join('')}</div></div><input id="grade" type="hidden" value="${selected}">`}
function setupGradeWheel(type,selected){const wheel=document.querySelector('#gradeWheel'),input=document.querySelector('#grade');if(!wheel||!input)return;const items=[...wheel.querySelectorAll('.grade-wheel-item')],itemHeight=items[0]?.offsetHeight||30;let ticking=false;function select(index,scroll=false){index=Math.max(0,Math.min(items.length-1,index));const item=items[index];input.value=item.dataset.grade;items.forEach((el,i)=>{const on=i===index;el.classList.toggle('selected',on);el.setAttribute('aria-selected',on?'true':'false')});if(scroll)wheel.scrollTo({top:index*itemHeight,behavior:'smooth'})}const initial=Math.max(0,items.findIndex(x=>x.dataset.grade===selected));requestAnimationFrame(()=>{wheel.scrollTop=initial*itemHeight;select(initial)});wheel.addEventListener('scroll',()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{select(Math.round(wheel.scrollTop/itemHeight));ticking=false})},{passive:true});items.forEach((item,index)=>item.onclick=()=>select(index,true))}
function todayDefaultGym(){const start=dayStart(new Date()),end=start+86400000;return state.climbs.filter(x=>x.gym&&((x.date>=start&&x.date<end)||dayAttempts(x,start)>0)).sort((a,b)=>b.date-a.date)[0]?.gym||''}
function showClimbForm(id=null,forceProject=false,preferredType=null,day=null){
 const c=id?state.climbs.find(x=>x.id===id):null;
 // The stepper edits one day's attempts: the tapped session row's day, or today.
 const entryDay=day??dayStart(),entryIsToday=entryDay===dayStart();
 const otherAttempts=c?c.attempts-dayAttempts(c,entryDay):0;
 const initialAttempts=c?dayAttempts(c,entryDay):1;
 const sentOtherDay=c&&!c.isProject&&sendDay(c)!==entryDay;
 const attemptsLabel=otherAttempts>0?`Attempts ${entryIsToday?'today':'this session'}`:'Attempts';
 const attemptsHint=otherAttempts>0?`<small class="muted attempt-hint">${c.attempts} total · ${plural(sessionCount(c),'session')}</small>`:'';
 const type=c?.type||preferredType||'Boulder';
 const selectedGrade=c?.grade||rememberedGrade(type);
 const selectedSportStyle=sportStyles.includes(c?.sportStyle)?c.sportStyle:rememberedSportStyle();
 const defaultGym=c?.gym||todayDefaultGym();
 const savedGyms=[...new Set(state.gyms.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const gymIsSaved=defaultGym&&savedGyms.some(g=>g.toLowerCase()===defaultGym.toLowerCase());
 openModal(c?'Edit climb':forceProject?'Add a project':'Log a climb',`<form id="climbForm" class="form-grid"><div class="segmented"><button type="button" data-type="Boulder" class="${type==='Boulder'?'active':''}">Boulder</button><button type="button" data-type="Sport" class="${type==='Sport'?'active':''}">Sport</button></div><div id="sportStyleWrap" class="field ${type==='Sport'?'':'hidden'}"><label>Sport style</label><div class="segmented">${sportStyles.map(style=>`<button type="button" data-sport-style="${esc(style)}" class="${style===selectedSportStyle?'active':''}">${esc(style)}</button>`).join('')}</div><input id="sportStyle" type="hidden" value="${esc(selectedSportStyle)}"></div><section class="form-card"><label class="field-title">Grade</label><div id="gradePicker">${gradeWheelMarkup(type,selectedGrade)}</div><div class="attempts-gym"><div class="field"><label>${attemptsLabel}</label><div class="attempt-stepper"><button type="button" id="attemptMinus" aria-label="Decrease attempts"><img src="assets/decrease.svg" alt="" width="16" height="16"></button><output id="attempts">${initialAttempts}</output><button type="button" id="attemptPlus" aria-label="Increase attempts"><img src="assets/increase.svg" alt="" width="16" height="16"></button></div>${attemptsHint}</div><label class="field grow">Gym<select id="gymSelect"><option value="">Select gym</option>${savedGyms.map(g=>`<option value="${esc(g)}" ${gymIsSaved&&g.toLowerCase()===defaultGym.toLowerCase()?'selected':''}>${esc(g)}${isCrag(g)?' (crag)':''}</option>`).join('')}<option value="__new__" ${defaultGym&&!gymIsSaved?'selected':''}>Add new gym…</option></select></label></div><label class="checkbox-row ${defaultGym?'':'hidden'}" id="cragWrap"><input id="cragCheck" type="checkbox" ${isCrag(defaultGym)?'checked':''}> This is a crag (outdoor)</label><label id="newGymWrap" class="field ${defaultGym&&!gymIsSaved?'':'hidden'}">New gym<input id="newGym" value="${defaultGym&&!gymIsSaved?esc(defaultGym):''}" autocomplete="off"></label></section><section class="form-card"><h3 class="card-title">Route details</h3><div class="field"><label>Incline</label><div id="inclines" class="chips">${inclines.map(x=>`<button type="button" class="chip incline-chip ${c?.incline===x?'on':''}" data-incline="${esc(x)}">${esc(x)}</button>`).join('')}</div><input id="incline" type="hidden" value="${esc(c?.incline||'')}"></div><div class="field"><label>Hold types</label><div id="holds" class="chips">${chipSet(holds,c?.holdTypes)}</div></div><div class="field"><label>Key moves</label><div id="moves" class="chips">${chipSet(moves,c?.keyMoves)}</div></div>${forceProject?'':`<label class="checkbox-row"><input id="project" type="checkbox" ${c?.isProject?'checked':''}> Didn't send yet (keep as project)</label>`}<label>Description / notes<textarea id="description">${esc(c?.description||'')}</textarea></label></section><div class="modal-actions climb-form-actions">${c?'<button type="button" id="deleteClimb" class="btn danger">Delete</button>':''}<button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn btn-save">${forceProject&&!c?'Save project':c?'Save':'Save climb'}</button></div></form>`,()=>{
  const form=document.querySelector('#climbForm');
  const projectCheck=document.querySelector('#project');
  // 0 is allowed for unsent entries (a project not tried yet, or a session you're clearing); a send needs at least 1.
  const minAttempts=()=>(forceProject||projectCheck?.checked||sentOtherDay)?0:1;
  let currentType=type,attemptCount=Math.max(minAttempts(),initialAttempts);
  const attemptOut=document.querySelector('#attempts');
  const setAttempts=n=>{attemptCount=Math.max(minAttempts(),n);attemptOut.textContent=attemptCount};
  setAttempts(attemptCount);
  if(projectCheck)projectCheck.onchange=()=>setAttempts(attemptCount);
  const bindAttemptButton=(button,delta)=>{let holdTimer=null,repeatTimer=null,held=false;const stop=()=>{held=false;clearTimeout(holdTimer);clearInterval(repeatTimer);holdTimer=repeatTimer=null};button.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();held=true;setAttempts(attemptCount+delta);try{button.setPointerCapture(e.pointerId)}catch(_){};holdTimer=setTimeout(()=>{if(!held)return;repeatTimer=setInterval(()=>setAttempts(attemptCount+delta),120)},350)});button.addEventListener('pointerup',stop);button.addEventListener('pointercancel',stop);button.addEventListener('lostpointercapture',stop);button.addEventListener('contextmenu',e=>e.preventDefault());button.addEventListener('dblclick',e=>e.preventDefault())};
  bindAttemptButton(document.querySelector('#attemptMinus'),-1);
  bindAttemptButton(document.querySelector('#attemptPlus'),1);
  const gymSelect=document.querySelector('#gymSelect'),newGymWrap=document.querySelector('#newGymWrap'),newGym=document.querySelector('#newGym');
  const cragWrap=document.querySelector('#cragWrap'),cragCheck=document.querySelector('#cragCheck');
  gymSelect.onchange=()=>{const adding=gymSelect.value==='__new__';cragWrap.classList.toggle('hidden',!gymSelect.value);cragCheck.checked=adding?false:isCrag(gymSelect.value);newGymWrap.classList.toggle('hidden',!adding);if(adding)setTimeout(()=>newGym.focus(),0)};
  const sportStyleWrap=document.querySelector('#sportStyleWrap'),sportStyleInput=document.querySelector('#sportStyle');
  form.querySelectorAll('[data-sport-style]').forEach(btn=>btn.onclick=()=>{sportStyleInput.value=btn.dataset.sportStyle;form.querySelectorAll('[data-sport-style]').forEach(x=>x.classList.toggle('active',x===btn))});
  setupGradeWheel(currentType,selectedGrade);
  form.querySelectorAll('[data-type]').forEach(btn=>btn.onclick=()=>{currentType=btn.dataset.type;form.querySelectorAll('[data-type]').forEach(x=>x.classList.toggle('active',x===btn));sportStyleWrap.classList.toggle('hidden',currentType!=='Sport');const picked=c&&c.type===currentType?c.grade:rememberedGrade(currentType);document.querySelector('#gradePicker').innerHTML=gradeWheelMarkup(currentType,picked);setupGradeWheel(currentType,picked)});
  const inclineInput=document.querySelector('#incline');
  form.querySelectorAll('.incline-chip').forEach(ch=>ch.onclick=()=>{inclineInput.value=ch.dataset.incline;form.querySelectorAll('.incline-chip').forEach(x=>x.classList.toggle('on',x===ch))});
  form.querySelectorAll('#holds .chip,#moves .chip').forEach(ch=>ch.onclick=()=>ch.classList.toggle('on'));
  form.onsubmit=e=>{e.preventDefault();const gym=(gymSelect.value==='__new__'?newGym.value:gymSelect.value).trim()||null;const isProject=forceProject?true:projectCheck?.checked||false;const val=c?{...c}:{id:uid(),date:Date.now(),attempts:0,attemptLog:[]};setDayAttempts(val,entryDay,attemptCount);if(!isProject&&(!c||c.isProject)){if(!dayAttempts(val,entryDay))setDayAttempts(val,entryDay,1);val.date=entryIsToday?Date.now():entryDay+12*3600000}Object.assign(val,{grade:document.querySelector('#grade').value,type:currentType,sportStyle:currentType==='Sport'?sportStyleInput.value:null,gym,incline:document.querySelector('#incline').value||null,holdTypes:selectedChips('#holds'),keyMoves:selectedChips('#moves'),description:document.querySelector('#description').value.trim()||null,isProject});if(!isProject)delete val.dropped;val.isFlash=val.attempts===1&&!val.isProject;rememberGrade(val.type,val.grade);if(val.sportStyle)rememberSportStyle(val.sportStyle);if(gym){const was=isCrag(gym);if(cragCheck.checked&&!was)state.crags.push(gym);else if(!cragCheck.checked&&was)state.crags=state.crags.filter(g=>g.toLowerCase()!==gym.toLowerCase())}if(c)state.climbs=state.climbs.map(x=>x.id===c.id?val:x);else state.climbs.push(val);if(val.gym&&!state.gyms.some(g=>g.toLowerCase()===val.gym.toLowerCase()))state.gyms.push(val.gym);closeModal();save()};
  // Opened from the Projects tab (no session day): Delete only takes it off the list, keeping its session rows.
  if(c&&day==null&&c.isProject&&sessionCount(c)>0){document.querySelector('#deleteClimb').onclick=()=>{if(confirm('Remove from Projects? Its attempts stay in your session log.')){closeModal();removeProject(c.id)}};return}
  if(c)document.querySelector('#deleteClimb').onclick=()=>{if(confirm(sessionCount(c)>1?`Delete this climb and all ${c.attempts} attempts across ${sessionCount(c)} sessions?`:'Delete this climb?')){state.climbs=state.climbs.filter(x=>x.id!==c.id);closeModal();save()}}
 },{screen:true})
}
function chipSet(options,current){const cur=(current||'').split(',').map(x=>x.trim());return options.map(x=>`<button type="button" class="chip ${cur.includes(x)?'on':''}" data-value="${esc(x)}">${esc(x)}</button>`).join('')}
function selectedChips(sel){const xs=[...document.querySelector(sel).querySelectorAll('.chip.on')].map(x=>x.dataset.value);return xs.length?xs.join(','):null}
function projectGroups(){const projects=state.climbs.filter(c=>c.isProject&&!c.dropped&&c.type===projectsType).sort((a,b)=>lastActivity(b)-lastActivity(a)),map=new Map();projects.forEach(c=>{const gym=(c.gym||'No Gym').trim()||'No Gym',key=gym.toLowerCase();if(!map.has(key))map.set(key,{gym,climbs:[]});map.get(key).climbs.push(c)});return [...map.values()].sort((a,b)=>a.gym.localeCompare(b.gym))}
function renderProjects(){const groups=projectGroups();app.innerHTML=`<div class="stack"><div class="segmented project-type-tabs"><button onclick="projectsType='Boulder';renderProjects()" class="${projectsType==='Boulder'?'active':''}">Boulder</button><button onclick="projectsType='Sport';renderProjects()" class="${projectsType==='Sport'?'active':''}">Sport</button></div>${groups.length?groups.map(projectGymCard).join(''):`<div class="empty">No active ${projectsType.toLowerCase()} projects.</div>`}</div><button class="fab" aria-label="Add project" onclick="showClimbForm(null,true,'${projectsType}')"><img src="assets/plus.svg" alt="" width="24" height="24"></button>`;setupClimbSwipeDelete()}
const OPEN_PROJECT_GYMS_KEY='climbtracker.openProjectGyms';
function openProjectGyms(){try{return new Set(JSON.parse(localStorage.getItem(OPEN_PROJECT_GYMS_KEY)||'[]'))}catch{return new Set()}}
function rememberProjectGym(el){const open=openProjectGyms(),key=el.dataset.gymKey;if(el.open)open.add(key);else open.delete(key);localStorage.setItem(OPEN_PROJECT_GYMS_KEY,JSON.stringify([...open]))}
function projectGymCard(group){const {gym,climbs:items}=group,key=`${projectsType}:${gym.toLowerCase()}`;return `<details class="card session-card project-gym-card" data-gym-key="${esc(key)}" ontoggle="rememberProjectGym(this)"${openProjectGyms().has(key)?' open':''}><summary class="session-summary"><div class="project-gym-summary-text"><strong>${esc(gym)}</strong><div class="muted">${items.length} project${items.length===1?'':'s'}</div></div><div class="session-summary-right"><span class="session-chevron" aria-hidden="true"></span></div></summary><div class="project-gym-climbs">${items.map(projectCard).join('')}</div></details>`}
function projectCard(c){const sportStyleTag=c.type==='Sport'&&c.sportStyle?` <span class="pill">${esc(c.sportStyle)}</span>`:'';return `<div class="swipe-delete-row project-swipe-row" data-climb-id="${c.id}"><button class="swipe-delete-action" type="button" aria-label="Delete ${displayGrade(c)} project">Delete</button><div class="card project-card clickable swipe-delete-content" data-project-id="${c.id}" role="button" tabindex="0" aria-label="Edit ${displayGrade(c)} project" onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button')){event.preventDefault();showClimbForm(${c.id})}"><button type="button" class="project-send-btn" aria-label="Log project as sent" onclick="event.stopPropagation();sendProject(${c.id})">✓</button><div class="project-card-main"><div class="grade">${displayGrade(c)}</div><div class="muted project-type-label">${esc(c.type)}${sportStyleTag}</div><div class="muted project-attempt-count">${projectMeta(c)}</div>${c.description?`<div class="project-description">${esc(c.description)}</div>`:''}</div><div class="project-card-actions"><button type="button" class="btn secondary project-attempt-btn" onclick="event.stopPropagation();projectAttempt(${c.id})">+1 Attempt</button></div></div></div>`}
function projectMeta(c){const today=dayAttempts(c,dayStart()),k=sessionCount(c);return `Attempts: ${c.attempts}${today?` · ${today} today`:''}${k>1?` · ${k} sessions`:''}`}
// Each tally lands on today's entry, so the project shows up in today's session on the Log tab.
function projectAttempt(id){const c=state.climbs.find(x=>x.id===id);if(!c)return;const today=dayStart();setDayAttempts(c,today,dayAttempts(c,today)+1);localStorage.setItem(STORE,JSON.stringify(state));const card=document.querySelector(`.project-card[data-project-id="${id}"]`),count=card?.querySelector('.project-attempt-count'),entry=document.querySelector(`.swipe-delete-row[data-climb-id="${id}"][data-day="${today}"] .entry-attempts`);if(count)count.textContent=projectMeta(c);if(entry)entry.textContent=plural(dayAttempts(c,today),'attempt')}
function sendProject(id){const c=state.climbs.find(x=>x.id===id);if(!c)return;const today=dayStart();setDayAttempts(c,today,dayAttempts(c,today)+1);c.isProject=false;c.isFlash=c.attempts===1;c.date=Date.now();save()}
function filteredStats(){return state.climbs.filter(c=>{
  if(c.isProject||c.type!==statsType)return false;
  if(statsRange==='month'&&c.date<statsRangeStart())return false;
  if(statsSportStyle&&c.sportStyle!==statsSportStyle)return false;
  if(statsSetting&&(isOutdoor(c)?'Outdoor':'Indoor')!==statsSetting)return false;
  if(statsGradeMin&&gradeScore(c.grade)<gradeScore(statsGradeMin))return false;
  if(statsGradeMax&&gradeScore(c.grade)>gradeScore(statsGradeMax))return false;
  if(statsGym&&(c.gym||'')!==statsGym)return false;
  if(statsIncline&&(c.incline||'')!==statsIncline)return false;
  const holds=(c.holdTypes||'').split(',').map(x=>x.trim()).filter(Boolean);
  const moves=(c.keyMoves||'').split(',').map(x=>x.trim()).filter(Boolean);
  if(statsHold&&!holds.includes(statsHold))return false;
  if(statsMove&&!moves.includes(statsMove))return false;
  return true;
})}


// Start of the "Last month" window: midnight on the same day one month ago.
function statsRangeStart(){const d=new Date(dayStart());d.setMonth(d.getMonth()-1);return d.getTime()}
function toggleStatsFilter(key,value){
  if(key==='range'){statsRange=statsRange===value?null:value;renderStats();return}
  if(key==='grade'){statsGradeMin=statsGradeMax=null;renderStats();return}
  const current={sportStyle:statsSportStyle,setting:statsSetting,gym:statsGym,incline:statsIncline,hold:statsHold,move:statsMove}[key];
  const next=current===value?null:value;
  if(key==='sportStyle')statsSportStyle=next;
  else if(key==='setting')statsSetting=next;
  else if(key==='gym')statsGym=next;
  else if(key==='incline')statsIncline=next;
  else if(key==='hold')statsHold=next;
  else if(key==='move')statsMove=next;
  renderStats();
}
function statsFilterChip(label,value,current,key){
  const on=current===value;
  return `<button type="button" class="chip stats-filter-chip ${on?'on':''}" data-filter-key="${esc(key)}" onclick='toggleStatsFilter(${JSON.stringify(key)},${JSON.stringify(value)})'>${esc(label)}</button>`;
}
function statsValues(climbs,field,multi=false){
  const s=new Set();climbs.forEach(c=>{if(multi){String(c[field]||'').split(',').map(x=>x.trim()).filter(Boolean).forEach(x=>s.add(x))}else{const v=String(c[field]||'').trim();if(v)s.add(v)}});return [...s].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
}
function statsCard(eyebrow,title,inner,pill=''){return `<div class="stats-chart-card"><div class="chart-head"><div><div class="chart-eyebrow">${esc(eyebrow)}</div><div class="stats-chart-title">${esc(title)}</div></div>${pill?`<span class="chart-pill">${esc(pill)}</span>`:''}</div>${inner}</div>`}
function makeVerticalGradeChart(items){
  if(!items||!items.length)return '<div class="chart-empty">No data yet</div>';
  const max=Math.max(1,...items.map(x=>x.value));
  const peak=items.findIndex(x=>x.value===max);
  return `<div class="vertical-grade-chart" role="img" aria-label="Grade distribution"><div class="vertical-grade-bars">${items.map((item,index)=>`<div class="vertical-grade-col${index===peak?' is-peak':''}"><div class="vertical-grade-value">${item.value}</div><div class="vertical-grade-track"><div class="vertical-grade-fill" style="height:${Math.max(1,item.value/max*100)}%"></div></div><div class="vertical-grade-label">${esc(item.label)}</div></div>`).join('')}</div></div>`;
}
// Sends in the stats grade range: one bar per month (or per week when filtered to the last month), stacked by exact grade (easiest at the bottom).
const MONTHLY_MAX_MONTHS=12;
// Ordered hue ramp (gold → orange → red → magenta → purple → indigo → navy) so neighbouring grades stay distinct.
const MONTHLY_PALETTE=[[244,201,93],[242,145,60],[224,84,52],[184,40,84],[133,45,135],[86,62,163],[42,82,150],[24,44,82]];
function monthlyGradeColor(i,n){const P=MONTHLY_PALETTE,t=(n>1?i/(n-1):1)*(P.length-1),lo=Math.floor(t),hi=Math.min(P.length-1,lo+1),f=t-lo;return `rgb(${P[lo].map((v,k)=>Math.round(v+(P[hi][k]-v)*f)).join(',')})`}
function weekStart(d){const x=new Date(dayStart(new Date(d)));x.setDate(x.getDate()-(x.getDay()+6)%7);return x.getTime()}
function sendBuckets(sends,weekly){
  const fmt=(t,o)=>new Date(t).toLocaleString('en-US',o);
  if(weekly){const out=[],now=weekStart(Date.now());for(let t=weekStart(statsRangeStart());t<=now;){out.push({key:t,label:fmt(t,{month:'short',day:'numeric'})});const n=new Date(t);n.setDate(n.getDate()+7);t=n.getTime()}return {buckets:out,keyOf:c=>weekStart(c.date)}}
  const monthKey=d=>{const x=new Date(d);return x.getFullYear()*12+x.getMonth()};
  const now=monthKey(Date.now()),first=Math.max(Math.min(...sends.map(c=>monthKey(c.date))),now-MONTHLY_MAX_MONTHS+1),multiYear=Math.floor(first/12)!==Math.floor(now/12),out=[];
  for(let k=first;k<=now;k++){const d=new Date(Math.floor(k/12),k%12,1),mon=fmt(d,{month:'short'});out.push({key:k,label:multiYear&&d.getMonth()===0?`${mon} ’${String(d.getFullYear()).slice(2)}`:mon})}
  return {buckets:out,keyOf:c=>monthKey(c.date)};
}
function makeMonthlyGradeChart(climbs,weekly,type,single){
  const fmtG=g=>(type==='Boulder'?'V':'5.')+g;
  const sends=climbs.filter(c=>c.grade);
  if(!sends.length)return `<div class="chart-empty">No sends ${weekly?'in the last month':'yet'}</div>`;
  const grades=[...new Set(sends.map(c=>c.grade))].sort((a,b)=>gradeScore(a)-gradeScore(b));
  const {buckets,keyOf}=sendBuckets(sends,weekly),byKey=new Map(buckets.map(b=>(b.counts=Object.fromEntries(grades.map(g=>[g,0])),b.total=0,[b.key,b])));
  sends.forEach(c=>{const b=byKey.get(keyOf(c));if(b){b.counts[c.grade]++;b.total++}});
  // A single-grade filter makes every bar one colour and every % bar 100%, so force counts and skip the legend.
  const max=Math.max(1,...buckets.map(b=>b.total)),pct=statsMonthlyPct&&!single;
  const bars=buckets.map(b=>{const segs=grades.filter(g=>b.counts[g]).map(g=>`<div class="monthly-seg" style="height:${b.counts[g]/b.total*100}%;background:${monthlyGradeColor(grades.indexOf(g),grades.length)}" title="${esc(fmtG(g))}: ${b.counts[g]}"></div>`).join('');
    return `<div class="vertical-grade-col"><div class="vertical-grade-value">${b.total?(pct?'100%':b.total):''}</div><div class="vertical-grade-track"><div class="monthly-bar" style="height:${b.total?(pct?100:b.total/max*100):0}%">${segs}</div></div><div class="vertical-grade-label">${b.label}</div></div>`}).join('');
  const legend=grades.map((g,i)=>`<span class="monthly-key"><i style="background:${monthlyGradeColor(i,grades.length)}"></i>${esc(fmtG(g))}</span>`).join('');
  return `<div class="vertical-grade-chart" role="img" aria-label="Sends by ${weekly?'week':'month'}"><div class="vertical-grade-bars">${bars}</div></div>${single?'':`<div class="monthly-legend">${legend}</div>`}`;
}
function monthlyGradeCard(climbs,type,single){
  const weekly=statsRange==='month';
  const pct=statsMonthlyPct&&!single,off=single?' disabled':'';
  const toggle=`<div class="chart-toggle${off}" role="group" aria-label="Show as"><button type="button" class="${pct?'':'on'}"${off} onclick="statsMonthlyPct=false;renderStats()">Count</button><button type="button" class="${pct?'on':''}"${off} onclick="statsMonthlyPct=true;renderStats()">%</button></div>`;
  return `<div class="stats-chart-card"><div class="chart-head"><div><div class="chart-eyebrow">Progress</div><div class="stats-chart-title">Sends by ${weekly?'week':'month'}</div></div>${toggle}</div>${makeMonthlyGradeChart(climbs,weekly,type,single)}</div>`;
}
// Grade range filter: the slider spans the whole grade scale from the easiest to the hardest logged grade.
// statsGradeMin/Max hold the chosen ends as grades; null means that end is open (at the scale's limit).
function statsGradeScale(base){const all=statsType==='Boulder'?boulder:sport,logged=base.map(c=>all.indexOf(c.grade)).filter(i=>i>=0);return logged.length?all.slice(Math.min(...logged),Math.max(...logged)+1):[]}
function normalizeStatsGradeRange(scale){const last=scale.length-1;let lo=statsGradeMin==null?0:scale.indexOf(statsGradeMin),hi=statsGradeMax==null?last:scale.indexOf(statsGradeMax);if(lo<0)lo=0;if(hi<0)hi=last;if(lo>hi)[lo,hi]=[hi,lo];statsGradeMin=lo>0?scale[lo]:null;statsGradeMax=hi<last?scale[hi]:null;return [lo,Math.max(lo,hi)]}
function gradeRangeLabel(scale,lo,hi,fmt){return lo===hi?fmt(scale[lo]):`${fmt(scale[lo])} – ${fmt(scale[hi])}`}
function gradeRangeFilter(scale,lo,hi,fmt){if(scale.length<2)return '';const last=scale.length-1,pct=i=>i/last*100;return `<div class="stats-filter-group"><div class="row between"><div class="stats-filter-label">Grade</div><div class="grade-range-value" id="gradeRangeValue">${esc(gradeRangeLabel(scale,lo,hi,fmt))}</div></div><div class="grade-range-slider" id="gradeRange" style="--lo:${pct(lo)}%;--hi:${pct(hi)}%"><div class="grade-range-track"><i></i></div><input type="range" min="0" max="${last}" step="1" value="${lo}" aria-label="Easiest grade"><input type="range" min="0" max="${last}" step="1" value="${hi}" aria-label="Hardest grade"></div><div class="grade-range-ends"><span>${esc(fmt(scale[0]))}</span><span>${esc(fmt(scale[last]))}</span></div></div>`}
// Dragging only moves the thumbs and label; letting go applies the range. A thumb can't pass the other one.
function setupGradeRange(scale,fmt){const el=document.querySelector('#gradeRange');if(!el)return;const [loIn,hiIn]=el.querySelectorAll('input'),label=document.querySelector('#gradeRangeValue'),last=scale.length-1;
  const sync=moved=>{let lo=+loIn.value,hi=+hiIn.value;if(lo>hi){if(moved===loIn)loIn.value=lo=hi;else hiIn.value=hi=lo}el.style.setProperty('--lo',lo/last*100+'%');el.style.setProperty('--hi',hi/last*100+'%');loIn.style.zIndex=lo===last?3:'';label.textContent=gradeRangeLabel(scale,lo,hi,fmt)};
  [loIn,hiIn].forEach(inp=>{inp.addEventListener('input',()=>sync(inp));inp.addEventListener('change',()=>{sync(inp);const lo=+loIn.value,hi=+hiIn.value;statsGradeMin=lo>0?scale[lo]:null;statsGradeMax=hi<last?scale[hi]:null;renderStats()})});sync()}
function renderStats(){
  const base=state.climbs.filter(c=>!c.isProject&&c.type===statsType);
  const scale=statsGradeScale(base),[lo,hi]=normalizeStatsGradeRange(scale),single=scale.length>1&&lo===hi;
  const gyms=statsValues(base,'gym'),incs=statsValues(base,'incline'),holds=statsValues(base,'holdTypes',true),moves=statsValues(base,'keyMoves',true);
  const cs=filteredStats(),sessions=new Set(cs.map(c=>dayStart(new Date(c.date)))),hard=getHardest(cs);
  const flashes=Object.entries(cs.filter(c=>c.isFlash).reduce((m,c)=>((m[c.grade]=(m[c.grade]||0)+1),m),{})).filter(([,n])=>n>=5).map(([g])=>g).sort((a,b)=>gradeScore(b)-gradeScore(a))[0];
  const counts=cs.reduce((m,c)=>((m[c.grade]=(m[c.grade]||0)+1),m),{});
  const gradeItems=Object.keys(counts).sort((a,b)=>gradeScore(a)-gradeScore(b)).map(g=>({label:(statsType==='Boulder'?'V':'5.')+g,value:counts[g]}));
  const gymItems=countSingleField(cs,'gym'),inclineItems=countSingleField(cs,'incline'),holdItems=countMultiField(cs,'holdTypes'),moveItems=countMultiField(cs,'keyMoves');
  // Active filters shown under the toolbar; tapping one removes it. The time range already shows in the range pill.
  const gradeFmt=g=>(statsType==='Boulder'?'V':'5.')+g;
  const active=[['sportStyle',statsSportStyle],['setting',statsSetting],['grade',statsGradeMin||statsGradeMax?gradeRangeLabel(scale,lo,hi,gradeFmt):null],['gym',statsGym],['incline',statsIncline],['hold',statsHold],['move',statsMove]].filter(([,v])=>v);
  const activeRow=active.length?`<div class="active-filters">${active.map(([k,v])=>{const label=v;return `<button type="button" class="chip on active-filter-chip" aria-label="Remove ${esc(label)} filter" onclick="toggleStatsFilter(${esc(JSON.stringify(k))},${esc(JSON.stringify(v))})">${esc(label)}<span class="active-filter-x" aria-hidden="true">×</span></button>`}).join('')}</div>`:'';
  const filterGroup=(title,values,current,key,format=x=>x)=>values.length?`<div class="stats-filter-group"><div class="stats-filter-label">${esc(title)}</div><div class="stats-filter-chips">${values.map(v=>statsFilterChip(format(v),v,current,key)).join('')}</div></div>`:'';
  app.innerHTML=`<div class="stack stats-page"><div class="segmented"><button onclick="statsType='Boulder';statsSportStyle=statsSetting=statsGradeMin=statsGradeMax=statsGym=statsIncline=statsHold=statsMove=null;renderStats()" class="${statsType==='Boulder'?'active':''}">Boulder</button><button onclick="statsType='Sport';statsSportStyle=statsSetting=statsGradeMin=statsGradeMax=statsGym=statsIncline=statsHold=statsMove=null;renderStats()" class="${statsType==='Sport'?'active':''}">Sport</button></div>
  <div class="stats-toolbar"><div class="range-pill"><i class="ico ico-calendar"></i><span>${statsRange==='month'?'Last month':'All time'}</span></div><button type="button" class="filter-btn${statsFiltersOpen?' on':''}" aria-expanded="${statsFiltersOpen}" onclick="statsFiltersOpen=!statsFiltersOpen;renderStats()"><i class="ico ico-filter"></i><span>Filters</span>${[statsRange,statsSportStyle,statsSetting,statsGradeMin||statsGradeMax,statsGym,statsIncline,statsHold,statsMove].filter(Boolean).length?`<span class="filter-badge">${[statsRange,statsSportStyle,statsSetting,statsGradeMin||statsGradeMax,statsGym,statsIncline,statsHold,statsMove].filter(Boolean).length}</span>`:''}</button></div>
  ${activeRow}
  <div class="card stats-filter-panel${statsFiltersOpen?'':' hidden'}"><div class="row between stats-filter-header"><h3>Filters</h3><button class="btn secondary stats-clear-btn" onclick="statsRange=statsSportStyle=statsSetting=statsGradeMin=statsGradeMax=statsGym=statsIncline=statsHold=statsMove=null;renderStats()">Clear</button></div>
    <div class="stats-filter-group"><div class="stats-filter-label">Time Range</div><div class="stats-filter-chips">${statsFilterChip('Last month','month',statsRange,'range')}</div></div>
    ${statsType==='Sport'?filterGroup('Sport Style',sportStyles,statsSportStyle,'sportStyle'):''}
    ${base.some(isOutdoor)?filterGroup('Setting',['Indoor','Outdoor'],statsSetting,'setting'):''}
    ${gradeRangeFilter(scale,lo,hi,gradeFmt)}
    ${filterGroup('Gym',gyms,statsGym,'gym')}
    ${filterGroup('Incline',incs,statsIncline,'incline')}
    ${filterGroup('Hold Type',holds,statsHold,'hold')}
    ${filterGroup('Key Move',moves,statsMove,'move')}
  </div>
  <div class="metric-grid"><div class="metric"><strong>${cs.length}</strong><small>Total climbs</small></div><div class="metric"><strong>${sessions.size?(cs.length/sessions.size).toFixed(1):'—'}</strong><small>Climbs / session</small></div><div class="metric"><strong>${cs.length?(cs.reduce((n,c)=>n+c.attempts,0)/cs.length).toFixed(1):'—'}</strong><small>Avg. attempts</small></div>${single?'':`<div class="metric hot"><strong>${hard?displayGrade(hard):'—'}</strong><small>Hardest grade</small></div><div class="metric"><strong>${flashes?(statsType==='Boulder'?'V':'5.')+flashes:'—'}</strong><small>Flash grade</small></div>`}<div class="metric"><strong>${cs.length?Math.round(cs.filter(c=>c.isFlash).length/cs.length*100)+'%':'—'}</strong><small>Flash rate</small></div></div>
  ${single?'':`${statsCard('Grade profile','Grade distribution',makeVerticalGradeChart(gradeItems),gradeItems.length?`${gradeItems[0].label}–${gradeItems[gradeItems.length-1].label}`:'')}`}
  ${monthlyGradeCard(cs,statsType,single)}
  ${statsGym?'':statsCard('Location','Climbs by gym',makeStatPieChart(gymItems,{ariaLabel:'Climbs by gym',centerLabel:'Climbs'}))}
  ${statsIncline?'':statsCard('Terrain','Inclines',makeStatPieChart(inclineItems,{ariaLabel:'Incline distribution',centerLabel:'Climbs'}))}
  ${statsCard('Grips','Hold types',makeStatPieChart(holdItems,{ariaLabel:'Hold type distribution',centerLabel:'Uses'}))}
  ${statsCard('Technique','Key moves',makeStatPieChart(moveItems,{ariaLabel:'Key move distribution',centerLabel:'Uses'}))}</div>`;
  setupGradeRange(scale,gradeFmt);
}

const LIFTS=['Bench Press','Squat','Weighted Pullup'];
const RUNS=[{kind:'Mile',goal:420},{kind:'5K',goal:1800}];
function latestBodyweight(){return [...state.logs].filter(l=>l.weight!=null&&Number.isFinite(Number(l.weight))).sort((a,b)=>b.date-a.date)[0]?.weight??null}
function fmtTime(s){s=Math.round(s);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`}
function fmtWeight(n){return `${Math.round(n*10)/10} lb`}
function parseTime(str){str=String(str).trim();if(/^\d{3,5}$/.test(str))str=str.slice(0,-2)+':'+str.slice(-2);const p=str.split(':').map(Number);if(!p[0]&&p.length===1||p.some(n=>!Number.isFinite(n)||n<0))return null;const s=p.length===1?p[0]*60:p.length===2?p[0]*60+p[1]:p.length===3?p[0]*3600+p[1]*60+p[2]:null;return s>0?s:null}
function trainPoints(kind,isRun){const byDay=new Map();state.workouts.filter(w=>w.kind===kind).forEach(w=>{const d=dayStart(new Date(w.date)),v=isRun?w.seconds:w.weight,cur=byDay.get(d);if(cur==null||(isRun?v<cur:v>cur))byDay.set(d,v)});return [...byDay.entries()].map(([date,value])=>({date,value})).sort((a,b)=>a.date-b.date)}
function trainChart(points,fmt){
  if(!points.length)return '<div class="chart-empty">No entries yet</div>';
  const W=360,H=190,pad={l:48,r:14,t:14,b:30},plotW=W-pad.l-pad.r,plotH=H-pad.t-pad.b;
  const vals=points.map(p=>p.value);
  let min=Math.min(...vals),max=Math.max(...vals);const margin=(max-min||max*.1||1)*.15;min=Math.max(0,min-margin);max+=margin;
  const start=points[0].date,end=points[points.length-1].date,x=d=>end===start?pad.l+plotW/2:pad.l+((d-start)/(end-start))*plotW,y=v=>pad.t+(1-(v-min)/(max-min))*plotH;
  const grid=[];for(let i=0;i<4;i++){const yy=pad.t+i*(plotH/3),val=max-i*((max-min)/3);grid.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W-pad.r}" y2="${yy.toFixed(1)}" class="chart-grid"/><text x="${pad.l-7}" y="${(yy+4).toFixed(1)}" text-anchor="end" class="chart-axis-label">${fmt(val)}</text>`)}
  const lbl=d=>new Date(d).toLocaleDateString(undefined,{month:'numeric',day:'numeric'});
  const xl=end===start?`<text x="${x(start).toFixed(1)}" y="${H-8}" text-anchor="middle" class="chart-axis-label">${lbl(start)}</text>`:`<text x="${pad.l}" y="${H-8}" text-anchor="start" class="chart-axis-label">${lbl(start)}</text><text x="${W-pad.r}" y="${H-8}" text-anchor="end" class="chart-axis-label">${lbl(end)}</text>`;
  const line=points.length>1?`<polyline points="${points.map(p=>`${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')}" class="chart-series-line"/>`:'';
  const dots=points.map(p=>{const cx=x(p.date).toFixed(1),cy=y(p.value).toFixed(1);return `<g class="chart-point-group" data-date="${p.date}" data-value="${p.value}" data-label="${esc(fmt(p.value))}"><circle cx="${cx}" cy="${cy}" r="19" class="chart-point-hit"/><circle cx="${cx}" cy="${cy}" r="6" class="chart-point"/></g>`}).join('');
  return `<div class="interactive-chart"><svg class="scatter-chart" viewBox="0 0 ${W} ${H}" role="img">${grid.join('')}<line x1="${pad.l}" y1="${pad.t+plotH}" x2="${W-pad.r}" y2="${pad.t+plotH}" class="chart-axis"/>${xl}${line}${dots}</svg><div class="chart-tooltip" hidden></div></div>`;
}
function trainCard(kind,isRun,goal){
  const pts=trainPoints(kind,isRun),fmt=isRun?fmtTime:v=>String(Math.round(v*10)/10),best=pts.length?(isRun?Math.min(...pts.map(p=>p.value)):Math.max(...pts.map(p=>p.value))):null;
  const pct=best==null||!goal?0:Math.min(100,Math.round(goal/best*100)),bw=latestBodyweight();
  const goalTxt=goal?`Goal: sub ${fmtTime(goal)}`:'';
  const recent=state.workouts.filter(w=>w.kind===kind).sort((a,b)=>b.date-a.date).slice(0,5);
  const stat=isRun?(best==null?'—':fmtTime(best)):(best==null?'—':fmtWeight(best));
  return `<div class="card train-card"><div class="row between"><h3>${esc(kind)}</h3><button class="btn" onclick="showWorkoutForm(${JSON.stringify(kind).replaceAll('"','&quot;')})">+ Log</button></div><div class="row between"><div><small class="muted">${isRun?'Best time':(kind==='Weighted Pullup'?'Heaviest added weight':'Heaviest weight')}</small><div class="big accent">${stat}</div></div>${goalTxt?`<span class="muted">${goalTxt}</span>`:''}</div>${goal?`<div class="progress"><i style="width:${pct}%"></i></div>`:''}${trainChart(pts,fmt)}${isRun?'':`<div class="metric"><small>% of Bodyweight</small><strong>${best==null?'—':bw?Math.round((best+(kind==='Weighted Pullup'?bw:0))/bw*100)+'%':'—'}</strong>${bw?`<small class="muted" style="margin:4px 0 0">at ${fmtWeight(bw)} bodyweight</small>`:'<small class="muted" style="margin:4px 0 0">Log your weight in the Body tab</small>'}</div>`}${recent.map(w=>`<button type="button" class="climb-row row between body-log-row" onclick="showWorkoutForm(${JSON.stringify(kind).replaceAll('"','&quot;')},${w.id})"><span>${ymd(w.date)}</span><span class="muted">${isRun?fmtTime(w.seconds):`${fmtWeight(w.weight)} × ${w.reps}`}</span></button>`).join('')}</div>`;
}
function renderTrain(){app.innerHTML=`<div class="stack">${LIFTS.map(k=>trainCard(k,false)).join('')}${RUNS.map(r=>trainCard(r.kind,true,r.goal)).join('')}</div>`}
function showWorkoutForm(kind,id=null){
  const w=id?state.workouts.find(x=>x.id===id):null,isRun=!LIFTS.includes(kind),lastW=state.workouts.filter(x=>x.kind===kind).sort((a,b)=>b.date-a.date)[0];
  openModal(`${w?'Edit':'Log'} ${kind}`,`<form id="workoutForm" class="form-grid"><label>Date<input id="wDate" type="date" value="${dateInputValue(w?.date||Date.now())}"></label>${isRun?`<label>Time (mm:ss)<input id="wTime" inputmode="numeric" placeholder="${kind==='Mile'?'7:00':'30:00'}" value="${w?fmtTime(w.seconds):''}" autocomplete="off"></label>`:`<label>${kind==='Weighted Pullup'?'Added weight (lbs)':'Weight (lbs)'}<input id="wWeight" type="number" step="0.5" min="0" inputmode="decimal" value="${w?.weight??lastW?.weight??''}"></label><label>Reps<input id="wReps" type="number" min="1" step="1" inputmode="numeric" value="${w?.reps??''}"></label>`}<div class="modal-actions">${w?'<button type="button" id="wDelete" class="btn danger">Delete</button>':''}<button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn">Save</button></div></form>`,()=>{
    const tEl=document.querySelector('#wTime');if(tEl)tEl.addEventListener('input',()=>{const d=tEl.value.replace(/\D/g,'').slice(0,5);tEl.value=d.length>=3?d.slice(0,-2)+':'+d.slice(-2):d});
    document.querySelector('#workoutForm').onsubmit=e=>{e.preventDefault();const date=dateInputToDay(document.querySelector('#wDate').value),val={id:w?.id||uid(),kind,date,weight:null,reps:null,seconds:null};
      if(isRun){val.seconds=parseTime(document.querySelector('#wTime').value);if(!val.seconds){alert('Enter a time like 7:05');return}}
      else{val.weight=parseFloat(document.querySelector('#wWeight').value);val.reps=parseInt(document.querySelector('#wReps').value);if(!Number.isFinite(val.weight)||val.weight<0||!(val.reps>=1)){alert('Enter a weight and at least 1 rep');return}}
      if(w)state.workouts=state.workouts.map(x=>x.id===w.id?val:x);else state.workouts.push(val);closeModal();save()};
    if(w)document.querySelector('#wDelete').onclick=()=>{if(confirm('Delete this entry?')){state.workouts=state.workouts.filter(x=>x.id!==w.id);closeModal();save()}}
  })
}

function todayLog(){return state.logs.find(l=>l.date===dayStart())}
function upsertLog(date,patch){let l=state.logs.find(x=>x.date===date);if(!l){l={id:uid(),date,calories:null,weight:null,calorieHistory:null};state.logs.push(l)}Object.assign(l,patch)}
function dateInputValue(ts){const d=new Date(ts),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`}
function dateInputToDay(value){const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?new Date(+m[1],+m[2]-1,+m[3]).getTime():dayStart()}
function selectedCalorieLog(){return state.logs.find(l=>dayStart(new Date(l.date))===calorieEntryDate)}
function setBodyChartRange(days){bodyChartRange=days;renderBody();requestAnimationFrame(bindBodyChartPoints)}

function installPersistentChartTooltipDismissal(container, hideTooltip) {
  if (!container) return;
  if (container._tooltipDismissHandler) {
    document.removeEventListener('pointerdown', container._tooltipDismissHandler, true);
  }
  const handler = (e) => {
    if (!container.contains(e.target)) hideTooltip();
  };
  container._tooltipDismissHandler = handler;
  document.addEventListener('pointerdown', handler, true);
}

function bodyWeightRegression(days=30){
  const end=dayStart(),start=end-(days-1)*86400000,dayMs=86400000;
  const points=state.logs.filter(l=>{const d=dayStart(new Date(l.date)),v=l.weight;return d>=start&&d<=end&&v!=null&&Number.isFinite(Number(v))}).map(l=>({date:dayStart(new Date(l.date)),value:Number(l.weight)})).sort((a,b)=>a.date-b.date);
  if(points.length<2)return null;
  const xs=points.map(p=>(p.date-start)/dayMs),ys=points.map(p=>p.value),xMean=xs.reduce((a,b)=>a+b,0)/xs.length,yMean=ys.reduce((a,b)=>a+b,0)/ys.length;
  const denom=xs.reduce((sum,x)=>sum+(x-xMean)**2,0);
  if(!denom)return null;
  const slope=xs.reduce((sum,x,i)=>sum+(x-xMean)*(ys[i]-yMean),0)/denom,intercept=yMean-slope*xMean;
  return {slopePerDay:slope,slopePerWeek:slope*7,startValue:intercept,endValue:intercept+slope*(days-1)};
}
function bodyWeightTrendLabel(){
  const regression=bodyWeightRegression(30);
  if(!regression)return '—';
  const weekly=Math.abs(regression.slopePerWeek)<0.05?0:regression.slopePerWeek;
  return `${weekly>0?'+':''}${weekly.toFixed(1)} lbs per week`;
}
function bodyScatterPlot(field,unit){
  const days=bodyChartRange,end=dayStart(),start=end-(days-1)*86400000;
  const points=state.logs.filter(l=>{const d=dayStart(new Date(l.date)),v=l[field];return d>=start&&d<=end&&(field!=='calories'||d<end)&&v!=null&&Number.isFinite(Number(v))}).map(l=>({date:dayStart(new Date(l.date)),value:Number(l[field])})).sort((a,b)=>a.date-b.date);
  if(!points.length)return `<div class="chart-empty">No ${field==='calories'?'calorie':'weight'} data in this period.</div>`;
  const W=360,H=210,pad={l:48,r:14,t:14,b:34},plotW=W-pad.l-pad.r,plotH=H-pad.t-pad.b;
  const regression=field==='weight'&&days===30?bodyWeightRegression(30):null;
  const scaleValues=points.map(p=>p.value);if(regression)scaleValues.push(regression.startValue,regression.endValue);
  let min=Math.min(...scaleValues),max=Math.max(...scaleValues);
  if(min===max){const bump=field==='weight'?2:Math.max(100,min*.08);min-=bump;max+=bump}else{const margin=(max-min)*.12;min-=margin;max+=margin} if(field==='calories')min=Math.max(0,min);
  const x=d=>pad.l+((d-start)/Math.max(1,end-start))*plotW,y=v=>pad.t+(1-(v-min)/Math.max(1,max-min))*plotH;
  const grid=[];for(let i=0;i<4;i++){const yy=pad.t+i*(plotH/3),val=max-i*((max-min)/3);grid.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W-pad.r}" y2="${yy.toFixed(1)}" class="chart-grid"/><text x="${pad.l-7}" y="${(yy+4).toFixed(1)}" text-anchor="end" class="chart-axis-label">${field==='weight'?val.toFixed(1):Math.round(val)}</text>`)}
  const labelCount=days===7?4:5,xLabels=[];for(let i=0;i<labelCount;i++){const d=start+i*((end-start)/(labelCount-1)),xx=x(d),dt=new Date(d);xLabels.push(`<text x="${xx.toFixed(1)}" y="${H-10}" text-anchor="middle" class="chart-axis-label">${dt.toLocaleDateString(undefined,{month:'numeric',day:'numeric'})}</text>`)}
  const line=points.length>1?`<polyline points="${points.map(p=>`${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')}" class="chart-series-line"/>`:'';
  const trendLine=regression?`<line x1="${x(start).toFixed(1)}" y1="${y(regression.startValue).toFixed(1)}" x2="${x(end).toFixed(1)}" y2="${y(regression.endValue).toFixed(1)}" class="chart-series-line" style="stroke-dasharray:6 6;opacity:.8"/>`:'';
  const dots=points.map((p,i)=>{const cx=x(p.date).toFixed(1),cy=y(p.value).toFixed(1);return `<g class="chart-point-group" data-date="${p.date}" data-value="${p.value}" data-field="${field}" data-unit="${unit}"><circle cx="${cx}" cy="${cy}" r="19" class="chart-point-hit"/><circle cx="${cx}" cy="${cy}" r="6" class="chart-point"/></g>`}).join('');
  return `<div class="interactive-chart"><svg class="scatter-chart" viewBox="0 0 ${W} ${H}" role="img">${grid.join('')}<line x1="${pad.l}" y1="${pad.t+plotH}" x2="${W-pad.r}" y2="${pad.t+plotH}" class="chart-axis"/>${xLabels.join('')}${trendLine}${line}${dots}</svg><div class="chart-tooltip" hidden></div></div>`;
}
function hideBodyChartTooltips(){
  document.querySelectorAll('.interactive-chart .chart-tooltip').forEach(t=>t.hidden=true);
  document.querySelectorAll('.interactive-chart .chart-point.active').forEach(x=>x.classList.remove('active'));
}
function showBodyChartPoint(group){
  const wrap=group.closest('.interactive-chart'),tip=wrap?.querySelector('.chart-tooltip');
  if(!wrap||!tip)return;
  hideBodyChartTooltips();
  group.querySelector('.chart-point')?.classList.add('active');
  const date=ymd(Number(group.dataset.date)),value=Number(group.dataset.value),field=group.dataset.field,unit=group.dataset.unit;
  tip.innerHTML=`<strong>${esc(date)}</strong><span>${group.dataset.label?esc(group.dataset.label):`${field==='weight'?value.toFixed(1):Math.round(value)} ${esc(unit)}`}</span>`;
  tip.hidden=false;
  const point=group.querySelector('.chart-point'),pr=point.getBoundingClientRect(),wr=wrap.getBoundingClientRect();
  requestAnimationFrame(()=>{
    const tr=tip.getBoundingClientRect();
    let left=pr.left-wr.left+pr.width/2-tr.width/2;
    left=Math.max(6,Math.min(wrap.clientWidth-tr.width-6,left));
    tip.style.left=`${left}px`;
    tip.style.top=`${Math.max(4,pr.top-wr.top-tr.height-8)}px`;
  });
}
function bindBodyChartPoints(){
  document.querySelectorAll('.chart-point-group').forEach(group=>{
    group.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'&&e.button!==0)return;
      e.preventDefault();
      e.stopPropagation();
      showBodyChartPoint(group);
    });
    group.addEventListener('touchstart',e=>{
      e.stopPropagation();
      showBodyChartPoint(group);
    },{passive:true});
  });
}

function renderBody(){const t=todayLog(),selected=selectedCalorieLog(),hist=(selected?.calorieHistory||'').split(',').filter(Boolean),past=[...state.logs].filter(l=>l.date<dayStart()).sort((a,b)=>b.date-a.date),weights=past.map(l=>l.weight).filter(x=>x!=null).slice(0,7),cals=past.map(l=>l.calories).filter(x=>x!=null).slice(0,7),aw=weights.length?weights.reduce((a,b)=>a+b,0)/weights.length:null,ac=cals.length?cals.reduce((a,b)=>a+b,0)/cals.length:null,goal=state.calorieGoal||0,isToday=calorieEntryDate===dayStart(),selectedLabel=isToday?'Today':ymd(calorieEntryDate);app.innerHTML=`<div class="stack"><div class="card"><div class="row between"><h3 class="accent">Today's Total: ${t?.calories||0} Cals</h3>${goal?`<span class="muted">Goal ${goal}</span>`:''}</div>${goal?`<div class="progress" style="margin-top:10px"><i style="width:${Math.min(100,(t?.calories||0)/goal*100)}%"></i></div>`:''}<div class="muted" style="margin-top:14px">Adding calories to <strong>${esc(selectedLabel)}</strong></div><div class="row" style="margin-top:10px"><input id="calInput" type="number" min="0" inputmode="numeric" placeholder="Add Calories"><button class="btn" onclick="addCalories()">Add</button></div><div class="muted" style="margin-top:8px">${esc(selectedLabel)} total: ${selected?.calories||0} Cals</div>${hist.length?`<div style="margin-top:12px">${hist.map((x,i)=>`<div class="cal-history row between"><span>Entry ${i+1}: ${x} Calories</span><button class="btn secondary" onclick="deleteCal(${i})">Delete</button></div>`).join('')}</div>`:''}</div><div class="card">${t?.weight!=null?`<div class="row between"><div><small class="muted">Today's Weight</small><div class="big">${t.weight} lbs</div></div><button class="btn secondary" onclick="showWeightForm()">Edit</button></div>`:`<div class="row"><input id="weightInput" type="number" step="0.1" inputmode="decimal" placeholder="Today's Weight (lbs)"><button class="btn" onclick="saveWeight()">Save</button></div>`}</div><div class="metric-grid"><div class="metric"><small>7-Day Avg Weight</small><strong>${aw!=null?aw.toFixed(1)+' lbs':'—'}</strong></div><div class="metric"><small>7-Day Avg Cals</small><strong>${ac!=null?Math.round(ac):'—'}</strong></div></div><div class="metric"><small>Weight Trend (1 Month)</small><strong>${bodyWeightTrendLabel()}</strong></div><div class="card body-chart-panel"><div class="row between chart-toolbar"><h3>History</h3><div class="segmented chart-range"><button onclick="setBodyChartRange(7)" class="${bodyChartRange===7?'active':''}">7 Days</button><button onclick="setBodyChartRange(30)" class="${bodyChartRange===30?'active':''}">1 Month</button></div></div><div class="body-chart-block"><div class="row between"><strong>Calories</strong><span class="muted">cal/day</span></div>${bodyScatterPlot('calories','cal')}</div><div class="body-chart-block"><div class="row between"><strong>Weight</strong><span class="muted">lbs</span></div>${bodyScatterPlot('weight','lb')}</div></div><div class="card"><h3>Recent Logs</h3>${state.logs.length?[...state.logs].sort((a,b)=>b.date-a.date).slice(0,10).map(l=>{const d=dayStart(new Date(l.date)),active=d===calorieEntryDate;return `<button type="button" class="climb-row row between body-log-row${active?' selected':''}" onclick="selectCalorieLog(${d})"><span>${ymd(l.date)}</span><span class="muted">${l.calories??'—'} cal · ${l.weight??'—'} lb</span></button>`}).join(''):'<div class="empty">No logs yet.</div>'}</div></div>`}
function selectCalorieLog(date){calorieEntryDate=dayStart(new Date(date));renderBody()}
function addCalories(){const n=parseInt(document.querySelector('#calInput').value);if(!Number.isFinite(n))return;const d=calorieEntryDate,l=state.logs.find(x=>dayStart(new Date(x.date))===d),arr=(l?.calorieHistory||'').split(',').filter(Boolean);arr.push(String(n));upsertLog(d,{calories:(l?.calories||0)+n,calorieHistory:arr.join(',')});save()}
function deleteCal(i){const l=selectedCalorieLog();if(!l)return;const arr=(l.calorieHistory||'').split(',').filter(Boolean),n=parseInt(arr[i])||0;arr.splice(i,1);l.calories=Math.max(0,(l.calories||0)-n);l.calorieHistory=arr.length?arr.join(','):null;save()}
function saveWeight(){const n=parseFloat(document.querySelector('#weightInput').value);if(!Number.isFinite(n))return;upsertLog(dayStart(),{weight:n});save()}
function showWeightForm(){const l=todayLog();openModal('Update Weight',`<form id="weightForm" class="form-grid"><label>Weight (lbs)<input id="modalWeight" type="number" step="0.1" value="${l?.weight||''}"></label><div class="modal-actions"><button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn">Save</button></div></form>`,()=>document.querySelector('#weightForm').onsubmit=e=>{e.preventDefault();const n=parseFloat(document.querySelector('#modalWeight').value);if(Number.isFinite(n)){upsertLog(dayStart(),{weight:n});closeModal();save()}})}
const THEME_KEY='climbtracker.theme',THEME_COLORS={light:'#f8f5ed',dark:'#1a1714'};
function currentTheme(){return document.documentElement.dataset.theme==='dark'?'dark':'light'}
function applyTheme(t){document.documentElement.dataset.theme=t;document.querySelector('meta[name=theme-color]').content=THEME_COLORS[t]}
function setTheme(t){localStorage.setItem(THEME_KEY,t);applyTheme(t);document.querySelectorAll('#themeToggle button').forEach(b=>b.classList.toggle('active',b.dataset.theme===t))}
applyTheme(currentTheme());
// Follow the system setting until the user picks a theme themselves.
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',e=>{if(!localStorage.getItem(THEME_KEY))applyTheme(e.matches?'dark':'light')});
function showSettings(){const last=localStorage.getItem('climbtracker.drive.lastBackup'),theme=currentTheme();openModal('Settings',`<div class="settings">
  <section class="settings-section"><h4 class="settings-heading">Appearance</h4><div id="themeToggle" class="segmented" role="group" aria-label="Theme"><button type="button" data-theme="light" class="${theme==='light'?'active':''}" onclick="setTheme('light')">Light</button><button type="button" data-theme="dark" class="${theme==='dark'?'active':''}" onclick="setTheme('dark')">Dark</button></div></section>
  <section class="settings-section"><h4 class="settings-heading">Body</h4><label>Daily Calorie Goal<input id="goal" type="number" min="0" inputmode="numeric" value="${state.calorieGoal||''}"></label></section>
  <section class="settings-section"><h4 class="settings-heading">Data</h4><div class="stack"><button class="btn" onclick="backupToGoogleDrive()">Back Up to Google Drive</button><button class="btn secondary" onclick="restoreFromGoogleDrive()">Restore From Google Drive</button>${last?`<div class="muted">Last Drive backup: ${esc(new Date(last).toLocaleString())}</div>`:''}<button class="btn secondary" onclick="exportCsv()">Download CSV Backup</button><button class="btn secondary" onclick="document.querySelector('#csvInput').click();closeModal()">Import CSV Backup</button></div></section>
</div>`,()=>{const goal=document.querySelector('#goal');goal.onchange=()=>{state.calorieGoal=Math.max(0,parseInt(goal.value)||0);save()};goal.onkeydown=e=>{if(e.key==='Enter')goal.blur()}})}
action.onclick=showSettings;
function csvEscape(v){v=v==null?'':String(v);return /[,"\n]/.test(v)?`"${v.replaceAll('"','""')}"`:v}
function formatCsvDate(ts){const d=new Date(ts),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`}
function buildCsv(){let s='[CLIMBS]\ngrade,type,date,gym,incline,holdTypes,keyMoves,description,attempts,isFlash,isProject,sportStyle,attemptLog,dropped\n';state.climbs.forEach(c=>s+=[c.grade,c.type,formatCsvDate(c.date),c.gym,c.incline,c.holdTypes,c.keyMoves,c.description,c.attempts,c.isFlash,c.isProject,c.sportStyle,Array.isArray(c.attemptLog)?c.attemptLog.map(e=>`${dateInputValue(e.d)}:${e.n}`).join('|'):'',c.dropped?'true':''].map(csvEscape).join(',')+'\n');if(state.crags.length){s+='\n[CRAGS]\nname\n';state.crags.forEach(g=>s+=csvEscape(g)+'\n')}if(state.workouts.length){s+='\n[WORKOUTS]\ndate,kind,weight,reps,seconds\n';state.workouts.forEach(w=>s+=[formatCsvDate(w.date),w.kind,w.weight,w.reps,w.seconds].map(csvEscape).join(',')+'\n')}if(state.logs.length){s+='\n[LOGS]\ndate,calories,weight,calorieHistory\n';state.logs.forEach(l=>s+=[formatCsvDate(l.date),l.calories,l.weight,l.calorieHistory].map(csvEscape).join(',')+'\n')}return s}
function exportCsv(){const blob=new Blob([buildCsv()],{type:'text/csv'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='climbing_data.csv';a.click();URL.revokeObjectURL(a.href);closeModal()}
function loadGoogleIdentity(){return new Promise((resolve,reject)=>{if(window.google?.accounts?.oauth2)return resolve();const existing=document.querySelector('script[data-google-identity]');if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',()=>reject(new Error('Could not load Google sign-in.')),{once:true});return}const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;script.dataset.googleIdentity='true';script.onload=resolve;script.onerror=()=>reject(new Error('Could not load Google sign-in.'));document.head.appendChild(script)})}
async function backupToGoogleDrive(){if(GOOGLE_CLIENT_ID.startsWith('PASTE_')){alert('Google Drive backup is not configured yet. Add your Google OAuth Client ID to app.js first.');return}try{await loadGoogleIdentity()}catch(e){alert(e.message);return}if(!googleTokenClient){googleTokenClient=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:DRIVE_SCOPE,callback:async response=>{if(response.error){alert(`Google authorization failed: ${response.error}`);return}try{await uploadDriveBackup(response.access_token)}catch(e){console.error(e);alert(`Drive backup failed: ${e.message}`)}}})}googleTokenClient.requestAccessToken({prompt:''})}
async function driveFetch(url,token,options={}){const headers=new Headers(options.headers||{});headers.set('Authorization',`Bearer ${token}`);const response=await fetch(url,{...options,headers});if(!response.ok){let detail='';try{detail=(await response.json()).error?.message||''}catch{}throw new Error(detail||`Google Drive returned ${response.status}`)}return response}
async function findDriveBackup(token){const q=encodeURIComponent(`name='${DRIVE_BACKUP_NAME.replaceAll("'","\\'")}' and trashed=false`);const fields=encodeURIComponent('files(id,name,modifiedTime)');const response=await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&orderBy=modifiedTime%20desc&pageSize=10&fields=${fields}`,token);const data=await response.json();return data.files?.[0]||null}
async function uploadDriveBackup(token){const csv=buildCsv();let file=await findDriveBackup(token);if(file){const response=await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(file.id)}?uploadType=media&fields=id,name,modifiedTime`,token,{method:'PATCH',headers:{'Content-Type':'text/csv;charset=utf-8'},body:csv});file=await response.json()}else{const boundary='climbtracker_'+Math.random().toString(36).slice(2);const metadata=JSON.stringify({name:DRIVE_BACKUP_NAME,mimeType:'text/csv'});const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: text/csv; charset=UTF-8\r\n\r\n${csv}\r\n--${boundary}--`;const response=await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',token,{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});file=await response.json()}localStorage.setItem('climbtracker.drive.lastBackup',new Date().toISOString());closeModal();alert(`Backup complete: ${file.name||DRIVE_BACKUP_NAME}`)}
async function restoreFromGoogleDrive(){if(GOOGLE_CLIENT_ID.startsWith('PASTE_')){alert('Google Drive backup is not configured yet. Add your Google OAuth Client ID to app.js first.');return}try{await loadGoogleIdentity()}catch(e){alert(e.message);return}if(!googleRestoreTokenClient){googleRestoreTokenClient=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:DRIVE_SCOPE,callback:async response=>{if(response.error){alert(`Google authorization failed: ${response.error}`);return}try{await downloadDriveBackup(response.access_token)}catch(e){console.error(e);alert(`Drive restore failed: ${e.message}`)}}})}googleRestoreTokenClient.requestAccessToken({prompt:''})}
async function downloadDriveBackup(token){const file=await findDriveBackup(token);if(!file){alert(`${DRIVE_BACKUP_NAME} was not found in Google Drive.`);return}const response=await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,token);const text=await response.text();const parsed=parseBackupCsv(text);if(!parsed.climbs.length&&!parsed.logs.length){throw new Error('The Drive backup does not contain any valid Climb Tracker data.')}const ok=confirm(`Restore ${parsed.climbs.length} climbs and ${parsed.logs.length} daily logs from Google Drive?\n\nThis will replace the climbs and daily logs currently stored on this device.`);if(!ok)return;applyParsedBackup(parsed,true);closeModal();save();alert(`Restore complete: ${parsed.climbs.length} climbs and ${parsed.logs.length} daily logs.`)}
function parseLine(line){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(q&&line[i+1]==='"'){cur+='"';i++}else q=!q}else if(c===','&&!q){out.push(cur);cur=''}else cur+=c}out.push(cur);return out}
function parseDate(s){const m=s.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);if(m)return new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]).getTime();const n=Number(s);return Number.isFinite(n)?n:Date.parse(s)}
function parseAttemptLog(s){return String(s).split('|').map(x=>x.match(/^(\d{4}-\d{2}-\d{2}):(\d+)$/)).filter(Boolean).map(m=>({d:dateInputToDay(m[1]),n:parseInt(m[2])})).filter(e=>e.n>0).sort((a,b)=>a.d-b.d)}
function parseBackupCsv(text){const lines=text.split(/\r?\n/);let sec='';const climbs=[],logs=[],crags=[],workouts=[];for(const raw of lines){const line=raw.trimEnd();if(!line)continue;if(line==='[CLIMBS]'){sec='c';continue}if(line==='[LOGS]'){sec='l';continue}if(line==='[CRAGS]'){sec='g';continue}if(line==='[WORKOUTS]'){sec='w';continue}if(sec==='w'){if(line.startsWith('date,kind'))continue;const p=parseLine(line),date=parseDate(p[0]);if(Number.isFinite(date)&&p[1])workouts.push({id:uid()+workouts.length,date,kind:p[1],weight:p[2]?parseFloat(p[2]):null,reps:p[3]?parseInt(p[3]):null,seconds:p[4]?parseFloat(p[4]):null});continue}if(sec==='g'){if(line!=='name')crags.push(parseLine(line)[0]);continue}if(line.startsWith('grade,type')||line.startsWith('date,calories'))continue;if(!sec&&line.includes(','))sec='c';const p=parseLine(line);if(sec==='c'&&p.length>=11){const date=parseDate(p[2]);if(!Number.isFinite(date))continue;climbs.push({id:uid()+climbs.length,grade:p[0],type:p[1],date,gym:p[3]||null,incline:p[4]||null,holdTypes:p[5]||null,keyMoves:p[6]||null,description:p[7]||null,attempts:parseInt(p[8])||1,isFlash:p[9].trim().toLowerCase()==='true',isProject:p[10].trim().toLowerCase()==='true',sportStyle:p[1]==='Sport'&&sportStyles.includes(p[11])?p[11]:null,...(p[12]?{attemptLog:parseAttemptLog(p[12])}:{}),...(p[13]?.trim().toLowerCase()==='true'?{dropped:true}:{})})}else if(sec==='l'&&p.length>=3){const date=parseDate(p[0]);if(!Number.isFinite(date))continue;logs.push({id:uid()+logs.length,date,calories:p[1]?parseInt(p[1]):null,weight:p[2]?parseFloat(p[2]):null,calorieHistory:p[3]||null})}}return {climbs,logs,crags,workouts}}
function applyParsedBackup(parsed,replace=false){if(replace){state.climbs=parsed.climbs;state.logs=parsed.logs;state.crags=parsed.crags||[];state.workouts=parsed.workouts||[];state.gyms=[]}else{state.workouts.push(...(parsed.workouts||[]));for(const g of parsed.crags||[])if(!isCrag(g))state.crags.push(g);state.climbs.push(...parsed.climbs);state.logs.push(...parsed.logs)}for(const c of state.climbs)if(c.gym&&!state.gyms.some(g=>g.toLowerCase()===c.gym.toLowerCase()))state.gyms.push(c.gym)}
csvInput.onchange=async()=>{const f=csvInput.files[0];if(!f)return;const parsed=parseBackupCsv(await f.text());applyParsedBackup(parsed,false);csvInput.value='';save();alert(`Imported ${parsed.climbs.length} climbs and ${parsed.logs.length} daily logs.`)};
if('serviceWorker' in navigator)window.addEventListener('load',async()=>{try{const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});await reg.update()}catch(e){console.warn('Service worker update failed',e)}});
render();

// bodyChartOutsideDismissV27
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('.interactive-chart'))return;
  hideBodyChartTooltips();
});
