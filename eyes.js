(()=>{
const btn=$('eyes'),status=$('eyeStatus'),center=$('centerEyes'),atlas=new Image();
atlas.src='eye-poses.webp';
const g=window.seraEyes={tx:0,ty:0,tpitch:0,x:0,y:0,pitch:0,head:0,detected:false,atlas};
let active=null,library=null;

function note(text){if(status.textContent!==text)status.textContent=text}
function load(){
  if(window.FaceMesh)return Promise.resolve();
  if(library)return library;
  return library=new Promise((ok,no)=>{
    let s=document.createElement('script');
    s.src='vendor/mesh/face_mesh.js';
    s.onload=ok;
    s.onerror=()=>{library=null;s.remove();no(Error('model'))};
    document.head.append(s);
  });
}
function stop(msg){
  let s=active;active=null;
  if(s){
    clearTimeout(s.timer);cancelAnimationFrame(s.frame);
    s.stream?.getTracks().forEach(t=>t.stop());
    s.video.pause();s.video.srcObject=null;s.video.remove();
    if(!s.busy)s.mesh?.close().catch(()=>{});
  }
  g.tx=g.ty=g.tpitch=0;g.detected=false;
  btn.textContent='눈맞춤';btn.setAttribute('aria-pressed','false');center.disabled=true;
  note(msg||'카메라 꺼짐');
}
function fail(e){
  return e.name==='NotAllowedError'?'카메라 권한 거부됨':
         e.name==='NotFoundError'?'카메라 없음':
         '카메라 모델 확인 필요';
}
btn.onclick=async()=>{
  if(active)return stop();
  if(!$('adult').checked){note('먼저 안내 확인 후 동의 필요');$('adult').focus();return}
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){note('HTTPS 및 카메라 필요');return}
  const s=active={video:document.createElement('video'),origin:[.5,.42,.16],last:-1,lastSeen:0};
  let v=s.video;v.muted=true;v.playsInline=true;v.setAttribute('aria-hidden','true');
  v.style.cssText='position:fixed;left:-8px;width:2px;height:2px;pointer-events:none';
  document.body.append(v);
  btn.textContent='눈맞춤 끄기';btn.setAttribute('aria-pressed','true');
  note('카메라 확인 중…');
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:480},height:{ideal:360},frameRate:{ideal:15,max:20}}});
    if(s!==active){stream.getTracks().forEach(t=>t.stop());return}
    s.stream=stream;
    stream.getVideoTracks()[0].onended=()=>{if(active===s)stop('카메라 연결 끊김')};
    v.srcObject=stream;await v.play();
    if(active!==s)return;
    note('얼굴 추적 모델 로딩 중…');
    await load();
    if(active!==s)return;
    s.mesh=new FaceMesh({locateFile:f=>new URL('vendor/mesh/'+f,document.baseURI).href});
    s.mesh.setOptions({maxNumFaces:1,refineLandmarks:true,minDetectionConfidence:.55,minTrackingConfidence:.55});
    s.mesh.onResults(r=>{
      if(s!==active)return;
      const p=r.multiFaceLandmarks?.[0],l=p?.[468],rr=p?.[473],nose=p?.[1],chin=p?.[152];
      if(!l||!rr){
        if(performance.now()-s.lastSeen>350){
          s.point=null;g.tx=g.ty=g.tpitch=0;g.detected=false;center.disabled=true;
          note('사람 없음 · 두리번거림');
        }
        return;
      }
      let x=(l.x+rr.x)/2,y=(l.y+rr.y)/2;
      let eyeMidY=(l.y+rr.y)/2;
      let faceSpan=chin&&nose?Math.max(.08,Math.abs(chin.y-eyeMidY)):.16;
      let pitchRatio=(nose?nose.y-eyeMidY:0)/faceSpan;
      s.point=[x,y,pitchRatio];s.lastSeen=performance.now();g.detected=true;center.disabled=false;
      const norm=(n,dead,gain)=>Math.sign(n)*Math.min(1,Math.max(0,Math.abs(n)-dead)*gain);
      g.tx=norm(s.origin[0]-x,.024,3.8);
      g.ty=norm(y-s.origin[1],.024,3.8);
      g.tpitch=norm(pitchRatio-s.origin[2],.05,2.2);
      note('얼굴·고개 추적 중');
    });
    async function tick(t){
      if(active!==s)return;
      if(t-(s.prev||0)>=85&&v.readyState>=2&&v.currentTime!==s.last){
        s.last=v.currentTime;s.prev=t;s.busy=true;
        try{await s.mesh.send({image:v})}catch(e){if(s===active)stop(fail(e))}
        finally{s.busy=false;if(s!==active){s.mesh.close().catch(()=>{});return}}
      }
      if(s===active)s.frame=requestAnimationFrame(tick);
    }
    s.frame=requestAnimationFrame(tick);
  }catch(e){if(s===active)stop(fail(e))}
};
center.onclick=()=>{if(active?.point){active.origin=[...active.point];g.tx=g.ty=g.tpitch=0}};
$('stop').addEventListener('click',()=>stop());
$('adult').addEventListener('change',()=>{if(!$('adult').checked)stop()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stop()});
window.addEventListener('pagehide',()=>stop());
})();