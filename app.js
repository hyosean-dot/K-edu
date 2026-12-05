const $=id=>document.getElementById(id),cv=$('face'),ctx=cv.getContext('2d'),img=new Image(),synth=window.speechSynthesis,R=window.SpeechRecognition||window.webkitSpeechRecognition;
let mode='idle',auto=false,rec=null,restart,commit,epoch=0,controller,history=[],lastResult=0,cadence=640,speech=null,mood='차분함',level=0,round=0,lastDraw=0,tilt=0,nod=0,lastActivity=performance.now(),watch;

const detailBox=$('detailBox'),adultBox=$('adult');
if(detailBox&&adultBox){
  detailBox.addEventListener('toggle',()=>{
    if(detailBox.open)adultBox.disabled=false;
  });
  adultBox.addEventListener('change',()=>{
    if(!detailBox.open&&adultBox.checked){
      adultBox.checked=false;
      adultBox.disabled=true;
      setSummary('상세 안내를 먼저 펼쳐 확인해 주세요.');
    }
  });
}

let vowelType='A';
let blinkFactor=0;
let nextBlinkTime=performance.now()+3000;
let isBlinking=false,blinkStartTime=0;

function summarize(t){
  const clean=(t||'').replace(/\s+/g,' ').trim();
  if(!clean)return '';
  const first=clean.split(/(?<=[.!?…。！？])\s+/)[0]||clean;
  return first.length>62?first.slice(0,61)+'…':first;
}
function setSummary(t){
  const s=summarize(t);
  if(s&&$('summaryText'))$('summaryText').textContent=s;
}
const sayStatus=t=>{$('status').textContent=t;setSummary(t)},now=()=>performance.now(),clip=(x,a,b)=>Math.max(a,Math.min(b,x));
function line(w,t){
  lastActivity=now();
  let p=document.createElement('p'),b=document.createElement('b');
  b.textContent=w+' ';
  p.append(b,document.createTextNode(t));
  $('log').append(p);
  $('log').scrollTop=$('log').scrollHeight;
  setSummary(`${w}: ${t}`);
}
img.onload=()=>requestAnimationFrame(draw);
img.onerror=()=>{$('photo').textContent='배포 폴더에 portrait.jpg를 넣어 주세요.';setSummary('portrait.jpg 파일을 확인해 주세요.')};
img.src='portrait.jpg';

function draw(t){
  requestAnimationFrame(draw);
  if(document.hidden||t-lastDraw<32)return;
  lastDraw=t;

  if(!isBlinking&&t>nextBlinkTime){
    isBlinking=true;
    blinkStartTime=t;
    nextBlinkTime=t+3500+Math.random()*2000;
  }
  if(isBlinking){
    let progress=(t-blinkStartTime)/160;
    if(progress>=1){isBlinking=false;blinkFactor=0}
    else{blinkFactor=Math.sin(progress*Math.PI)}
  }

  let a=0,o=0;
  if(speech){
    lastActivity=t;
    let f=speech.at+(t-speech.time)/speech.ms,i=Math.floor(f),ch=speech.text[i]||'',c=ch.charCodeAt(0)-44032,v=Math.floor(c/28)%21;
    if(ch.trim()&&!/[.,!?…]/.test(ch)){
      a=(c>=0&&c<11172?([0,2,4,6].includes(v)?1:[8,12,13,17].includes(v)?.72:.48):.56)*(.22+.78*Math.sin(Math.PI*(f-i))**.8);
      if([0,1,2,3].includes(v))vowelType='A';
      else if([4,5,6,7,20].includes(v))vowelType='IE';
      else if([8,9,10,11,12].includes(v))vowelType='O';
      else vowelType='U';
      o=(vowelType==='O'||vowelType==='U')?1:(vowelType==='IE'?-0.5:0);
    }
  }
  if(window.liveMeter){
    a=window.liveMeter();
    o=a*.4;
    if(a>.03)lastActivity=t;
  }

  level+=(a-level)*.56;
  round+=(o-round)*.34;

  const g=window.seraEyes;
  const hasPerson=Boolean(g&&g.detected);
  const idleTooLong=!hasPerson||(t-lastActivity>12000&&mode==='idle');

  let lookX=0,lookY=0,pitch=0;
  if(hasPerson){
    g.x+=(g.tx-g.x)*.24;
    g.y+=(g.ty-g.y)*.24;
    g.pitch+=(g.tpitch-g.pitch)*.2;
    g.head+=(g.x-g.head)*.065;
    lookX=g.x;lookY=g.y;pitch=g.pitch;
  }else if(g){
    g.x+=(0-g.x)*.1;g.y+=(0-g.y)*.1;g.pitch+=(0-g.pitch)*.1;g.head+=(0-g.head)*.08;
  }

  if(idleTooLong){
    const phase=t/1000;
    lookX=Math.sin(phase*.85)*.85;
    lookY=Math.sin(phase*1.7)*.22+.12;
    pitch=Math.sin(phase*1.7)*.28+.18;
  }

  let expressive=speech!=null||Boolean(window.liveMeter&&a>.025);
  let joy=expressive&&mood==='기쁨',soft=expressive&&mood==='공감',wow=expressive&&mood==='놀람',qn=expressive&&mood==='질문',sry=expressive&&mood==='미안함';
  let targetTilt=(soft?-.015:joy?.012:wow?.006:qn?.018:sry?-.01:0)-lookX*.045;
  let targetNod=(soft?.028:qn?-.02:sry?.03:0)+pitch*.065+(idleTooLong?Math.sin(t/900)*.022:0);

  tilt+=(targetTilt-tilt)*.1;
  nod+=(targetNod-nod)*.1;

  ctx.setTransform(.75,0,0,.75,0,0);
  ctx.translate(512,620);
  ctx.translate(lookX*28,nod*160+lookY*14);
  ctx.rotate(tilt);
  ctx.scale(1.02,1.02);
  ctx.translate(-512,-620+Math.sin(t/1600)*1.1+(expressive?Math.sin(t/(soft?600:360))*1.4:0));
  ctx.drawImage(img,0,0,1024,1024);

  let W=img.naturalWidth/1024,H=img.naturalHeight/1024;

  for(let x=444;x<580;x+=2){
    let d=(x-512)/66,k=Math.max(0,1-d*d);
    let edge=Math.exp(-((Math.abs(d)-.88)**2)/.035);
    let seam=580+3*Math.cos(d*3.4)-1.5*Math.cos(d*6);
    let heightMult=(vowelType==='A')?1.2:(vowelType==='IE')?.65:(vowelType==='O')?1.1:.85;
    let widthMult=(vowelType==='IE')?1.25:(vowelType==='U'||vowelType==='O')?.75:1.0;
    let up=seam-level*4.5*k*heightMult-(joy?3.5:soft?-1:0)*edge;
    let down=up+level*21*k*heightMult;
    let dx=512+(x-512)*widthMult-round*3.5*d*k;
    let ww=2.8*widthMult;

    ctx.drawImage(img,x*W,548*H,2.5*W,(seam-548)*H,dx,548,ww,up-548);
    if(down-up>.35){
      ctx.fillStyle='#4a222a';
      ctx.fillRect(dx,up-.2,ww,down-up+.7);
      if(level>.45&&k>.2){
        ctx.fillStyle='#d4b9ad';
        ctx.fillRect(dx,up,ww,(down-up)*.24);
      }
    }
    ctx.drawImage(img,x*W,seam*H,2.5*W,(636-seam)*H,dx,down,ww,636-down);
  }

  for(let cx of [414,610])for(let x=cx-74;x<cx+74;x+=3){
    let w=Math.cos((x-cx)/74*Math.PI/2)**2;
    let isLeftEye=cx===414;
    let qnOffset=qn?(isLeftEye?-7:-3):0;
    let sryOffset=sry?(w>.5?-5:2):0;
    let dy=w*(wow?-8:soft?-3:joy?-2:qnOffset+sryOffset);
    if(dy!==0){
      ctx.drawImage(img,x*W,330*H,3.5*W,48*H,x,330,3.5,48+dy);
      ctx.drawImage(img,x*W,378*H,3.5*W,34*H,x,378+dy,3.5,34-dy);
    }
  }

  if(g&&g.atlas.naturalWidth){
    let ix=Math.max(-8,Math.min(8,Math.round(8*lookX)));
    let iy=Math.max(-4,Math.min(4,Math.round(4*lookY)));
    if(ix||iy)ctx.drawImage(g.atlas,(ix+8)*301,(iy+4)*57,301,57,361,366,301,57);
  }

  if(blinkFactor>0.05){
    ctx.save();
    for(let cx of [414,610]){
      let blinkH=28*blinkFactor;
      ctx.beginPath();
      ctx.ellipse(cx,376+blinkH*.2,38,blinkH,0,0,Math.PI*2);
      ctx.fillStyle='rgba(230,210,198,0.92)';
      ctx.fill();
    }
    ctx.restore();
  }
}

function endRec(){clearTimeout(restart);clearTimeout(commit);if(rec){let r=rec;rec=null;r.onresult=r.onend=r.onerror=null;try{r.abort()}catch{}}}
function halt(){epoch++;endRec();clearTimeout(watch);auto=false;controller?.abort();speech=null;mode='idle';synth?.cancel();$('mic').textContent='음성 시작';$('tone').textContent='차분함';sayStatus('대화를 멈췄습니다.')}
function again(delay){clearTimeout(restart);if(auto)restart=setTimeout(listen,delay)}
function deadline(s){let open=/(그런데|그리고|그래서|음|어|저기|하면|지만|는데|하고|다가|,|…)$/.test(s),done=/[.!?。！？]$|(?:요|니다|까요|어요)$/.test(s);return Math.round(clip(cadence*.65+(open?1650:done?350:850),650,2900))}
function listen(){if(!auto||rec||mode!=='idle')return;let r=rec=new R();r.lang='ko-KR';r.interimResults=true;r.continuous=true;let base=$('entry').value.trim();sayStatus('듣고 있습니다…');r.onspeechstart=()=>{lastActivity=now();if(rec===r)clearTimeout(commit)};r.onresult=e=>{if(rec!==r)return;lastActivity=now();let text=Array.from(e.results,z=>z[0].transcript).join(' ').trim(),s=(base+' '+text).trim().slice(0,1000);$('entry').value=s;setSummary(`듣는 중: ${s}`);let t=now(),gap=t-lastResult;if(gap>150&&gap<2500)cadence=.78*cadence+.22*gap;lastResult=t;clearTimeout(commit);if(s)commit=setTimeout(()=>send(s),deadline(s)+(e.results[e.results.length-1].isFinal?0:550))};r.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;halt();sayStatus('마이크를 사용할 수 없습니다. 글로 입력해 주세요.')};r.onend=()=>{if(rec!==r)return;rec=null;again(220)};try{r.start()}catch{halt();sayStatus('마이크를 시작할 수 없습니다. 글로 입력할 수 있습니다.')}}
function feeling(s){
  if(/놀랍|정말[!?]|세상에|깜짝|뜻밖/.test(s))return '놀람';
  if(/무엇|왜|어떻게|인가요|나요|까요|\?/.test(s))return '질문';
  if(/죄송|미안|아쉽|어쩌지|잘못/.test(s))return '미안함';
  if(/걱정|힘들|속상|괜찮|천천히|지쳤/.test(s))return '공감';
  if(/기쁘|기뻐|반가|좋[아겠은]|축하|멋|즐거|행복|잘했/.test(s))return '기쁨';
  return '차분함';
}
let speed=172;
function speak(text){endRec();mode='talk';let id=epoch,parts=text.match(/[^.!?。！？\n]+[.!?。！？]*|[.!?。！？]+/g)||[text],idx=0;
function finish(failed){if(id!==epoch)return;clearTimeout(watch);speech=null;mode='idle';$('tone').textContent='차분함';sayStatus(failed?'낭독할 수 없어 글로 표시했습니다.':'대답을 마쳤습니다.');again(clip(cadence*.45+120,320,850))}
function next(){if(id!==epoch)return;if(idx>=parts.length)return finish(false);let s=parts[idx++].trim();if(!s)return next();if(!synth)return finish(true);let u=new SpeechSynthesisUtterance(s),start=0;u.lang='ko-KR';u.voice=synth.getVoices().find(v=>v.lang.startsWith('ko'))||null;mood=feeling(s);u.rate=mood==='공감'?.93:1;u.pitch=mood==='놀람'||mood==='질문'?1.08:1;
u.onstart=()=>{if(id!==epoch)return;start=now();lastActivity=start;speech={text:s,at:0,time:start,ms:speed};$('tone').textContent=mood;setSummary(`세라: ${s}`);sayStatus('세라가 말하고 있습니다.')};
u.onboundary=e=>{if(id===epoch&&speech&&e.name!=='sentence'){speech.at=e.charIndex;speech.time=now()}};
u.onend=()=>{if(id!==epoch)return;clearTimeout(watch);if(start&&s.length>3)speed=clip(.65*speed+.35*(now()-start)/s.length,90,280);speech=null;next()};
u.onerror=()=>finish(true);
watch=setTimeout(()=>{if(id!==epoch)return;u.onend=u.onerror=u.onstart=u.onboundary=null;synth.cancel();finish(true)},Math.max(9000,s.length*450+4000));synth.speak(u)}next()}

async function send(s){if(!s.trim()||mode!=='idle')return;s=s.trim().slice(0,1000);lastActivity=now();endRec();$('entry').value='';mode='wait';sayStatus('세라가 답을 생각하고 있습니다…');line('나',s);let id=epoch,turns=[...history.slice(-8),{role:'user',text:s}];controller=new AbortController();let timer=setTimeout(()=>controller?.abort(),32000);try{let r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Adult-Consent':$('adult').checked?'yes':'no'},body:JSON.stringify({turns}),signal:controller.signal});let d=await r.json();if(id!==epoch)return;if(!r.ok||!d.text)throw Error(d.error||'연결하지 못했습니다.');history=[...turns,{role:'model',text:d.text}];line('세라',d.text);speak(d.text)}catch(e){if(id===epoch){halt();$('entry').value=s;sayStatus(e.name==='SyntaxError'?'서버 배포가 필요합니다. 미리듣기는 사용할 수 있습니다.':e.message)}}finally{clearTimeout(timer)}}

$('form').onsubmit=e=>{e.preventDefault();if(mode!=='idle'){let was=auto;halt();auto=was;if(was)$('mic').textContent='음성 종료'}send($('entry').value)};
$('mic').onclick=()=>{lastActivity=now();if(auto)return halt();halt();auto=true;$('mic').textContent='음성 종료';listen()};
$('stop').onclick=halt;
$('demo').onclick=()=>{halt();let s='만나서 반가워요! 혹시 질문이 있으신가요? 죄송하지만 천천히 말씀해 주세요.';line('미리듣기',s);speak(s)};
if(!R||!window.isSecureContext){$('mic').disabled=true;$('mic').textContent='글 전용'}
document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()});