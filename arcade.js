(() => {
  'use strict';

  const root = document.documentElement;
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const titleEl = document.getElementById('gameTitle');
  const stageIndex = document.getElementById('stageIndex');
  const hintEl = document.getElementById('controlHint');
  const overlay = document.getElementById('gameOverlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const pauseButton = document.getElementById('pauseButton');
  const restartButton = document.getElementById('restartButton');
  const tabs = [...document.querySelectorAll('.game-tab')];
  const touchButtons = [...document.querySelectorAll('[data-dir]')];
  const W = canvas.width;
  const H = canvas.height;
  const live = window.XALZEROPH_LIVE || {};
  const liveRepos = Array.isArray(live.repositories?.source) ? live.repositories.source : [];
  const liveSignals = Array.isArray(live.researchSignals) ? live.researchSignals : [];
  const liveLanguages = Array.isArray(live.languages) ? live.languages : [];
  const liveContribution = live.contributions?.current?.summary || {};
  const liveContributionDays = Array.isArray(live.contributions?.current?.days)
    ? live.contributions.current.days
    : [];
  const snapshotHash = String(live.snapshotHash || 'xalzeroph-arcade');
  const liveSourceEl = document.getElementById('liveSource');

  const hashNumber = value => {
    let h = 2166136261;
    for (const ch of String(value)) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const makeRng = salt => {
    let state = hashNumber(snapshotHash + ':' + salt) || 1;
    return () => {
      state += 0x6D2B79F5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const stableNoise = (x, y, salt = '') => hashNumber(snapshotHash + ':' + salt + ':' + x + ':' + y) / 4294967295;

  let gameName = 'snake';
  let game = null;
  let paused = false;
  let last = performance.now();
  let pointer = { x: W / 2, y: H / 2, down: false };
  let swipeStart = null;
  const keys = new Set();

  const safeGet = key => {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  };
  const safeSet = (key, value) => {
    try { localStorage.setItem(key, value); } catch (_) {}
  };

  const language = () => {
    const current = window.XALZEROPH_LOCALE?.get?.() || root.dataset.lang;
    return current === 'zh' ? 'zh' : 'en';
  };
  const copy = {
    en: {
      snakeTitle:'Contribution Snake', snakeHint:'Arrow keys / WASD · swipe or use the touch pad',
      breakoutTitle:'Signal Breakout', breakoutHint:'A / D or ← / → · pointer also moves the paddle',
      orbitTitle:'Orbit Dodger', orbitHint:'A / D or ← / → rotates · survive incoming research signals',
      memoryTitle:'Signal Memory', memoryHint:'Click / tap cards · arrow keys + Enter also work',
      over:'Game over', complete:'System cleared', replay:'Press R or Restart to run it again.',
      pause:'Pause', resume:'Resume', restart:'Restart'
    },
    zh: {
      snakeTitle:'贡献贪吃蛇', snakeHint:'方向键 / WASD · 滑动或使用屏幕方向键',
      breakoutTitle:'信号打砖块', breakoutHint:'A / D 或 ← / → · 指针也可控制挡板',
      orbitTitle:'轨道闪避', orbitHint:'A / D 或 ← / → 旋转 · 躲避进入轨道的研究信号',
      memoryTitle:'信号记忆', memoryHint:'点击 / 触摸卡片 · 方向键 + Enter 也支持',
      over:'本轮结束', complete:'系统清空', replay:'按 R 或“重开”再次运行。',
      pause:'暂停', resume:'继续', restart:'重开'
    }
  };
  const text = () => copy[language()];

  const colors = () => {
    const css = getComputedStyle(root);
    const get = name => css.getPropertyValue(name).trim();
    return {
      bg:get('--bg'), paper:get('--paper'), ink:get('--ink'), muted:get('--muted'), soft:get('--soft'),
      line:get('--line-strong'), ghost:get('--ghost'), blue:get('--blue'), violet:get('--violet'),
      teal:get('--teal'), gold:get('--gold'), cyan:get('--cyan'), green:get('--green')
    };
  };

  const setScore = value => {
    const score = Math.max(0, Math.floor(value));
    scoreEl.textContent = score;
    const key = 'arcade-best-' + gameName;
    const previous = Number(safeGet(key) || 0);
    const best = Math.max(previous, score);
    if (best !== previous) safeSet(key, String(best));
    bestEl.textContent = best;
  };

  const showOverlay = completed => {
    overlayTitle.textContent = completed ? text().complete : text().over;
    overlayText.textContent = text().replay;
    overlay.hidden = false;
  };
  const hideOverlay = () => { overlay.hidden = true; };

  const clear = () => {
    const p = colors();
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);
  };

  const drawGrid = (step, opacity = .15) => {
    const p = colors();
    ctx.save();
    ctx.strokeStyle = p.line;
    ctx.globalAlpha = opacity;
    ctx.lineWidth = 1;
    for (let x = step; x < W; x += step) {
      ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); ctx.stroke();
    }
    for (let y = step; y < H; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke();
    }
    ctx.restore();
  };

  const label = (value, x, y, align = 'left') => {
    const p = colors();
    ctx.fillStyle = p.soft;
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  };

  class Snake {
    constructor() { this.reset(); }

    buildCalendar() {
      const rows = liveContributionDays
        .map(item => [String(item?.[0] || ''), Math.max(0, Number(item?.[1] || 0))])
        .filter(item => /^\d{4}-\d{2}-\d{2}$/.test(item[0]));
      if (!rows.length) return [];

      const first = new Date(rows[0][0] + 'T00:00:00Z');
      const offset = Number.isFinite(first.getTime()) ? first.getUTCDay() : 0;

      return rows.map(([date,count],index) => {
        const linear = index + offset;
        return { date, count, x: Math.floor(linear / 7), y: linear % 7 };
      });
    }

    reset() {
      this.calendar = this.buildCalendar();
      this.cols = Math.max(53, 1 + Math.max(0, ...this.calendar.map(cell => cell.x)));
      this.rows = 7;
      this.cell = Math.max(12, Math.floor(Math.min(16, (W - 48) / this.cols)));
      this.boardWidth = this.cols * this.cell;
      this.boardHeight = this.rows * this.cell;
      this.offsetX = Math.round((W - this.boardWidth) / 2);
      this.offsetY = Math.round((H - this.boardHeight) / 2) + 12;
      this.activeCells = this.calendar.filter(cell => cell.count > 0);
      this.maxCount = Math.max(1, ...this.activeCells.map(cell => cell.count));
      this.eaten = new Set();
      this.random = makeRng('snake-real-calendar');
      this.snake = [{x:4,y:3},{x:3,y:3},{x:2,y:3},{x:1,y:3}];
      this.dir = {x:1,y:0};
      this.next = {x:1,y:0};
      this.acc = 0;
      const streak = Number(liveContribution.longestStreak || 0);
      this.interval = Math.max(82, 142 - Math.min(48, streak * 2));
      this.score = 0;
      this.dead = false;
      this.food = this.spawn();
      setScore(0);
      hideOverlay();
    }

    keyFor(point) { return point.x + ':' + point.y; }

    spawn() {
      const remaining = this.activeCells.filter(cell => !this.eaten.has(this.keyFor(cell)));
      if (!remaining.length) return null;

      const available = remaining.filter(cell =>
        !this.snake?.some(segment => segment.x === cell.x && segment.y === cell.y)
      );
      const candidates = available.length ? available : remaining;
      return {...candidates[Math.floor(this.random() * candidates.length)]};
    }

    direction(x,y) {
      if (Math.abs(x) > Math.abs(y)) y = 0;
      else x = 0;
      x = Math.sign(x); y = Math.sign(y);
      if (!x && !y) return;
      if (this.dir.x + x === 0 && this.dir.y + y === 0) return;
      this.next = {x,y};
    }

    key(k) {
      if (k === 'arrowup' || k === 'w') this.direction(0,-1);
      if (k === 'arrowdown' || k === 's') this.direction(0,1);
      if (k === 'arrowleft' || k === 'a') this.direction(-1,0);
      if (k === 'arrowright' || k === 'd') this.direction(1,0);
    }

    update(dt) {
      if (this.dead) return;
      if (!this.food && this.activeCells.length) {
        this.dead = true;
        showOverlay(true);
        return;
      }

      this.acc += dt;
      while (this.acc >= this.interval) {
        this.acc -= this.interval;
        this.dir = this.next;

        const head = {
          x: (this.snake[0].x + this.dir.x + this.cols) % this.cols,
          y: (this.snake[0].y + this.dir.y + this.rows) % this.rows
        };

        if (this.snake.some(segment => segment.x === head.x && segment.y === head.y)) {
          this.dead = true;
          showOverlay(false);
          return;
        }

        this.snake.unshift(head);

        if (this.food && head.x === this.food.x && head.y === this.food.y) {
          this.eaten.add(this.keyFor(this.food));
          const bonus = 1 + Math.floor(Math.log2(Number(this.food.count || 0) + 1));
          this.score += bonus;
          setScore(this.score);
          this.food = this.spawn();
          this.interval = Math.max(62, this.interval - 1.35);

          if (!this.food && this.eaten.size >= this.activeCells.length) {
            this.dead = true;
            showOverlay(true);
            return;
          }
        } else {
          this.snake.pop();
        }
      }
    }

    drawCell(cell,p) {
      const px=this.offsetX+cell.x*this.cell;
      const py=this.offsetY+cell.y*this.cell;
      const eaten=this.eaten.has(this.keyFor(cell));
      const ratio=cell.count>0 ? Math.log1p(cell.count)/Math.log1p(this.maxCount) : 0;

      if (cell.count <= 0) {
        ctx.globalAlpha=.48;
        ctx.fillStyle=p.ghost;
      } else if (eaten) {
        ctx.globalAlpha=.12;
        ctx.fillStyle=p.green;
      } else {
        ctx.globalAlpha=.2 + ratio*.76;
        ctx.fillStyle=p.green;
      }

      const inset=Math.max(1,Math.floor(this.cell*.18));
      ctx.fillRect(px+inset,py+inset,this.cell-inset*2,this.cell-inset*2);
    }

    draw() {
      clear();
      const p=colors();

      label('LIVE GITHUB CONTRIBUTION BOARD · 53 WEEKS × 7 DAYS',this.offsetX,82);
      label(
        'ACTIVE '+this.activeCells.length+' · EATEN '+this.eaten.size+' · TOTAL '+String(liveContribution.total || 0),
        W-this.offsetX,
        82,
        'right'
      );

      this.calendar.forEach(cell => this.drawCell(cell,p));
      ctx.globalAlpha=1;
      ctx.strokeStyle=p.line;
      ctx.lineWidth=1;
      ctx.strokeRect(this.offsetX-.5,this.offsetY-.5,this.boardWidth+1,this.boardHeight+1);

      const weekdays=['S','M','T','W','T','F','S'];
      ctx.fillStyle=p.soft;
      ctx.font='600 8px ui-monospace, monospace';
      ctx.textAlign='right';
      weekdays.forEach((day,row)=>{
        ctx.fillText(day,this.offsetX-7,this.offsetY+row*this.cell+this.cell*.72);
      });

      if (this.food) {
        const fx=this.offsetX+this.food.x*this.cell+this.cell/2;
        const fy=this.offsetY+this.food.y*this.cell+this.cell/2;
        ctx.fillStyle=p.gold;
        ctx.beginPath();
        ctx.arc(fx,fy,Math.max(4,this.cell*.34),0,Math.PI*2);
        ctx.fill();
      }

      this.snake.forEach((segment,index)=>{
        const px=this.offsetX+segment.x*this.cell;
        const py=this.offsetY+segment.y*this.cell;
        const inset=index===0?2:3;
        ctx.fillStyle=index===0?p.cyan:p.ink;
        ctx.globalAlpha=Math.max(.28,1-index*.06);
        ctx.fillRect(px+inset,py+inset,this.cell-inset*2,this.cell-inset*2);
      });
      ctx.globalAlpha=1;

      const foodText=this.food
        ? this.food.date+' · '+this.food.count+' contributions'
        : 'ALL ACTIVE DAYS CLEARED';
      label('WRAP BOARD · SELF COLLISION',this.offsetX,H-58);
      label('FOOD · '+foodText,W-this.offsetX,H-58,'right');
      label('SCORE WEIGHT = 1 + floor(log₂(contributions + 1))',this.offsetX,H-34);
    }
  }

  class Breakout {
    constructor() { this.reset(); }
    reset() {
      this.paddle={x:W/2-70,y:H-38,w:140,h:12};
      this.ball={x:W/2,y:H-72,r:7,vx:240,vy:-260};
      this.bricks=[]; this.score=0; this.dead=false;
      const palette=['blue','violet','teal','gold','cyan'];
      const rows=(liveSignals.length ? liveSignals.slice(0,5) : [{slug:'model'},{slug:'signal'},{slug:'system'},{slug:'evidence'},{slug:'reality'}]);
      this.rowLabels=rows.map(item=>String(item.slug || 'signal').toUpperCase());
      rows.forEach((signal,row)=>{
        const strength=Math.max(4,Math.min(10,Math.round(Number(signal.repositoryCount || 1) * 2 + Number(signal.score || 0) / 8)));
        for(let col=0;col<strength;col++) {
          this.bricks.push({x:34+col*84,y:64+row*36,w:72,h:20,alive:true,color:palette[row%palette.length],signal:signal.slug||''});
        }
      });
      setScore(0); hideOverlay();
    }
    key() {}
    direction(x) { this.paddle.x += Math.sign(x) * 42; }
    update(dt) {
      if(this.dead) return;
      const sec=Math.min(.028,dt/1000);
      if(keys.has('arrowleft')||keys.has('a')) this.paddle.x-=380*sec;
      if(keys.has('arrowright')||keys.has('d')) this.paddle.x+=380*sec;
      if(pointer.down) this.paddle.x += (pointer.x-this.paddle.w/2-this.paddle.x)*Math.min(1,sec*14);
      this.paddle.x=Math.max(0,Math.min(W-this.paddle.w,this.paddle.x));

      const b=this.ball;
      b.x+=b.vx*sec; b.y+=b.vy*sec;
      if(b.x<b.r||b.x>W-b.r){b.vx*=-1;b.x=Math.max(b.r,Math.min(W-b.r,b.x));}
      if(b.y<b.r){b.vy=Math.abs(b.vy);}

      const p=this.paddle;
      if(b.vy>0&&b.y+b.r>=p.y&&b.y-b.r<=p.y+p.h&&b.x>=p.x&&b.x<=p.x+p.w){
        const hit=(b.x-(p.x+p.w/2))/(p.w/2);
        b.vx=320*hit; b.vy=-Math.abs(b.vy)*1.025;
      }
      for(const brick of this.bricks){
        if(!brick.alive) continue;
        if(b.x+b.r>brick.x&&b.x-b.r<brick.x+brick.w&&b.y+b.r>brick.y&&b.y-b.r<brick.y+brick.h){
          brick.alive=false; b.vy*=-1; this.score+=10; setScore(this.score); break;
        }
      }
      if(this.bricks.every(brick=>!brick.alive)){this.dead=true;showOverlay(true);}
      if(b.y>H+30){this.dead=true;showOverlay(false);}
    }
    draw(){
      clear(); drawGrid(45,.08);
      const p=colors();
      this.bricks.forEach(brick=>{
        if(!brick.alive)return;
        ctx.fillStyle=p[brick.color];ctx.globalAlpha=.74;ctx.fillRect(brick.x,brick.y,brick.w,brick.h);
      });
      ctx.globalAlpha=.72;ctx.fillStyle=p.soft;ctx.font='600 8px ui-monospace, monospace';ctx.textAlign='right';
      (this.rowLabels||[]).forEach((name,row)=>ctx.fillText(name,W-12,78+row*36));
      ctx.globalAlpha=1;
      ctx.fillStyle=p.ink;ctx.fillRect(this.paddle.x,this.paddle.y,this.paddle.w,this.paddle.h);
      ctx.fillStyle=p.cyan;ctx.beginPath();ctx.arc(this.ball.x,this.ball.y,this.ball.r,0,Math.PI*2);ctx.fill();
      label('MODEL → SIGNAL → SYSTEM → EVIDENCE',14,H-14);
      label('BREAK EVERY LAYER',W-14,H-14,'right');
    }
  }

  class Orbit {
    constructor() { this.reset(); }
    reset() {
      this.angle=0;this.radius=155;this.score=0;this.dead=false;this.spawnAcc=0;this.objects=[];
      setScore(0);hideOverlay();
    }
    key() {}
    direction(x) { this.angle += Math.sign(x) * .24; }
    update(dt) {
      if(this.dead)return;
      const sec=Math.min(.03,dt/1000);
      if(keys.has('arrowleft')||keys.has('a'))this.angle-=2.5*sec;
      if(keys.has('arrowright')||keys.has('d'))this.angle+=2.5*sec;
      this.spawnAcc+=sec;
      if(this.spawnAcc>.48){
        this.spawnAcc=0;
        const names=['blue','violet','teal','gold','cyan'];
        this.random=this.random||makeRng('orbit');
        const language=liveLanguages.length ? liveLanguages[this.objects.length % liveLanguages.length] : {name:'signal',percent:10};
        const weight=Math.max(0,Number(language.percent || 0));
        this.objects.push({a:this.random()*Math.PI*2,r:420,s:90+this.random()*75,size:5+Math.min(10,Math.sqrt(weight)*1.4),c:names[this.objects.length%names.length],label:String(language.name||'signal').slice(0,10)});
      }
      const cx=W/2,cy=H/2;
      const px=cx+Math.cos(this.angle)*this.radius,py=cy+Math.sin(this.angle)*this.radius;
      this.objects.forEach(o=>o.r-=o.s*sec);
      for(const o of this.objects){
        const ox=cx+Math.cos(o.a)*o.r,oy=cy+Math.sin(o.a)*o.r;
        if(Math.hypot(px-ox,py-oy)<o.size+9){this.dead=true;showOverlay(false);return;}
      }
      const before=this.objects.length;
      this.objects=this.objects.filter(o=>o.r>28);
      const passed=before-this.objects.length;
      if(passed){this.score+=passed;setScore(this.score);}
    }
    draw(){
      clear();
      const p=colors(),cx=W/2,cy=H/2;
      ctx.save();ctx.translate(cx,cy);
      [62,110,155,205,260].forEach(r=>{
        ctx.beginPath();ctx.strokeStyle=p.line;ctx.globalAlpha=.5;ctx.setLineDash(r===155?[6,8]:[2,10]);ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
      });
      ctx.setLineDash([]);ctx.globalAlpha=1;
      ctx.strokeStyle=p.violet;ctx.lineWidth=1.3;
      ctx.beginPath();ctx.moveTo(-300,0);ctx.lineTo(300,0);ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,-250);ctx.lineTo(0,250);ctx.stroke();
      ctx.restore();
      this.objects.forEach(o=>{
        const ox=cx+Math.cos(o.a)*o.r,oy=cy+Math.sin(o.a)*o.r;
        ctx.fillStyle=p[o.c];ctx.beginPath();ctx.arc(ox,oy,o.size,0,Math.PI*2);ctx.fill();
        ctx.fillStyle=p.soft;ctx.font='600 8px ui-monospace, monospace';ctx.textAlign='left';ctx.fillText(o.label||'',ox+o.size+4,oy+3);
      });
      const px=cx+Math.cos(this.angle)*this.radius,py=cy+Math.sin(this.angle)*this.radius;
      ctx.fillStyle=p.ink;ctx.beginPath();ctx.arc(px,py,9,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=p.cyan;ctx.beginPath();ctx.arc(px,py,3,0,Math.PI*2);ctx.fill();
      label('TOPOLOGY / LIVE ORBIT',14,H-14);
      label('SURVIVE THE SIGNAL FIELD',W-14,H-14,'right');
    }
  }

  class Memory {
    constructor() { this.reset(); }
    reset() {
      const repoTokens=liveRepos.slice(0,4).map(repo=>String(repo.name||'').slice(0,3).toUpperCase());
      const languageTokens=liveLanguages.slice(0,2).map(item=>String(item.name||'').slice(0,3).toUpperCase());
      const signalTokens=liveSignals.slice(0,2).map(item=>String(item.slug||'').slice(0,3).toUpperCase());
      const values=[...repoTokens,...languageTokens,...signalTokens,'X','∞'].filter(Boolean).slice(0,8);
      while(values.length<8) values.push(['0','ℵ₀','λ','∑','∇','π','μ','Δ'][values.length]);
      const rng=makeRng('memory');
      const deck=[...values,...values].map((v,i)=>({v,i,sort:rng()})).sort((a,b)=>a.sort-b.sort);
      this.cards=deck.map(({v},i)=>({v,open:false,done:false,i}));
      this.first=null;this.second=null;this.lock=0;this.score=0;this.moves=0;this.selected=0;this.dead=false;
      setScore(0);hideOverlay();
    }
    layout(){return{x:214,y:52,w:108,h:100,g:16};}
    key(k){
      const col=this.selected%4,row=Math.floor(this.selected/4);
      if(k==='arrowleft')this.selected=row*4+(col+3)%4;
      if(k==='arrowright')this.selected=row*4+(col+1)%4;
      if(k==='arrowup')this.selected=((row+3)%4)*4+col;
      if(k==='arrowdown')this.selected=((row+1)%4)*4+col;
      if(k==='enter'||k===' ')this.flip(this.selected);
    }
    direction(x,y){
      if(Math.abs(x)>Math.abs(y))this.key(x<0?'arrowleft':'arrowright');
      else this.key(y<0?'arrowup':'arrowdown');
    }
    pointerDown(x,y){
      const box=this.layout();
      for(let i=0;i<16;i++){
        const col=i%4,row=Math.floor(i/4);
        const left=box.x+col*(box.w+box.g),top=box.y+row*(box.h+box.g);
        if(x>=left&&x<=left+box.w&&y>=top&&y<=top+box.h){this.selected=i;this.flip(i);break;}
      }
    }
    flip(index){
      if(this.lock>0||this.dead)return;
      const card=this.cards[index];
      if(!card||card.open||card.done)return;
      card.open=true;
      if(this.first===null){this.first=index;return;}
      this.moves+=1;
      const firstCard=this.cards[this.first];
      if(firstCard.v===card.v){
        firstCard.done=true;card.done=true;this.first=null;this.score+=20;setScore(this.score);
        if(this.cards.every(c=>c.done)){this.dead=true;showOverlay(true);}
      }else{
        this.second=index;this.lock=650;
      }
    }
    update(dt){
      if(this.lock>0){
        this.lock-=dt;
        if(this.lock<=0){
          if(this.first!==null)this.cards[this.first].open=false;
          if(this.second!==null)this.cards[this.second].open=false;
          this.first=null;this.second=null;
        }
      }
    }
    draw(){
      clear();drawGrid(40,.07);
      const p=colors(),box=this.layout();
      this.cards.forEach((card,i)=>{
        const col=i%4,row=Math.floor(i/4);
        const x=box.x+col*(box.w+box.g),y=box.y+row*(box.h+box.g);
        ctx.globalAlpha=card.done ? .45 : 1;
        ctx.fillStyle=card.done?p.green:(card.open?p.ink:p.paper);
        ctx.fillRect(x,y,box.w,box.h);
        ctx.globalAlpha=1;
        ctx.strokeStyle=i===this.selected?p.cyan:p.line;
        ctx.lineWidth=i===this.selected?3:1;
        ctx.strokeRect(x+.5,y+.5,box.w-1,box.h-1);
        ctx.textAlign='center';
        if(card.open||card.done){
          ctx.fillStyle=card.done?p.ink:p.bg;
          ctx.font='700 28px ui-monospace, monospace';
          ctx.fillText(card.v,x+box.w/2,y+60);
        }else{
          ctx.fillStyle=p.soft;
          ctx.font='600 10px ui-monospace, monospace';
          ctx.fillText(String(i+1).padStart(2,'0'),x+box.w/2,y+55);
        }
      });
      label('MATCH RESEARCH SYMBOLS',14,H-14);
      label('MOVES '+this.moves,W-14,H-14,'right');
    }
  }

  const meta={
    snake:['01 / SNAKE','snakeTitle','snakeHint',Snake],
    breakout:['02 / BREAKOUT','breakoutTitle','breakoutHint',Breakout],
    orbit:['03 / ORBIT','orbitTitle','orbitHint',Orbit],
    memory:['04 / MEMORY','memoryTitle','memoryHint',Memory]
  };

  const updateLanguage = () => {
    document.documentElement.lang=language()==='zh'?'zh-CN':'en';
    document.querySelectorAll('[data-en][data-zh]').forEach(el=>{el.textContent=el.dataset[language()];});
    if(liveSourceEl){
      const repos=Number(live.repositories?.totals?.repos || liveRepos.length || 0);
      const total=Number(liveContribution.total || 0);
      const cells=liveContributionDays.length;
      liveSourceEl.textContent=(language()==='zh'?'实时数据':'LIVE DATA')+' · '+repos+' repos · '+total+' contributions · '+cells+' daily cells · '+snapshotHash.slice(0,8);
    }
    const [,titleKey,hintKey]=meta[gameName];
    titleEl.textContent=text()[titleKey];
    hintEl.textContent=text()[hintKey];
    pauseButton.textContent=paused?text().resume:text().pause;
    restartButton.textContent=text().restart;
    if(!overlay.hidden){
      overlayText.textContent=text().replay;
      overlayTitle.textContent=game?.dead&&gameName==='memory'&&game.cards?.every(c=>c.done)?text().complete:text().over;
    }
  };

  const selectGame = name => {
    gameName=name;
    const [index,titleKey,hintKey,Game]=meta[name]||meta.snake;
    game=new Game();paused=false;
    stageIndex.textContent=index;titleEl.textContent=text()[titleKey];hintEl.textContent=text()[hintKey];
    pauseButton.textContent=text().pause;
    tabs.forEach(tab=>{
      const active=tab.dataset.game===name;
      tab.classList.toggle('active',active);
      tab.setAttribute('aria-selected',String(active));
    });
    bestEl.textContent=Number(safeGet('arcade-best-'+name)||0);
    canvas.focus({preventScroll:true});
  };

  const togglePause = () => {
    if(!game)return;
    paused=!paused;
    pauseButton.textContent=paused?text().resume:text().pause;
  };
  const restart = () => {
    if(!game)return;
    game.reset();paused=false;pauseButton.textContent=text().pause;
  };

  const canvasPoint = event => {
    const rect=canvas.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*W/rect.width,y:(event.clientY-rect.top)*H/rect.height};
  };

  addEventListener('keydown',event=>{
    if(event.target.closest?.('#spatial'))return;
    const key=event.key.toLowerCase();
    if(['arrowup','arrowdown','arrowleft','arrowright',' ','enter'].includes(key))event.preventDefault();
    if(key==='p'){togglePause();return;}
    if(key==='r'){restart();return;}
    keys.add(key);
    if(game&&!paused)game.key?.(key);
  },{passive:false});
  addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));

  canvas.addEventListener('pointermove',event=>{
    const point=canvasPoint(event);
    pointer={...pointer,...point};
    if(gameName==='breakout')pointer.down=true;
  });
  canvas.addEventListener('pointerdown',event=>{
    const point=canvasPoint(event);
    pointer={...point,down:true};swipeStart={...point};
    game?.pointerDown?.(point.x,point.y);
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointerup',event=>{
    const end=canvasPoint(event);pointer.down=false;
    if(swipeStart){
      const dx=end.x-swipeStart.x,dy=end.y-swipeStart.y;
      if(Math.hypot(dx,dy)>28)game?.direction?.(dx,dy);
    }
    swipeStart=null;
  });

  touchButtons.forEach(button=>button.addEventListener('click',()=>{
    const vectors={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
    const vector=vectors[button.dataset.dir];
    game?.direction?.(vector[0],vector[1]);
  }));
  tabs.forEach(tab=>tab.addEventListener('click',()=>selectGame(tab.dataset.game)));
  pauseButton.addEventListener('click',togglePause);
  restartButton.addEventListener('click',restart);

  document.getElementById('themeToggle').addEventListener('click',()=>{
    root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';
    safeSet('theme',root.dataset.theme);
  });
  document.getElementById('langToggle').addEventListener('click',()=>{
    const next = language()==='en' ? 'zh' : 'en';
    if (window.XALZEROPH_LOCALE?.set) {
      window.XALZEROPH_LOCALE.set(next);
    } else {
      root.dataset.lang = next;
      safeSet('lang', next);
      updateLanguage();
    }
  });
  addEventListener('xalzeroph:localechange', updateLanguage);

  const loop = now => {
    const dt=Math.min(40,now-last);last=now;
    if(game&&!paused)game.update(dt);
    if(game)game.draw();
    if(paused){
      const p=colors();
      ctx.fillStyle=p.bg;ctx.globalAlpha=.68;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
      ctx.fillStyle=p.ink;ctx.font='700 34px ui-sans-serif, sans-serif';ctx.textAlign='center';
      ctx.fillText(language()==='zh'?'已暂停':'PAUSED',W/2,H/2);
    }
    requestAnimationFrame(loop);
  };

  updateLanguage();
  selectGame('snake');
  requestAnimationFrame(loop);
})();