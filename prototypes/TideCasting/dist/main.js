const main=document.querySelector('main'), nav=document.querySelector('nav'), zoom=document.querySelector('#zoom');
const moods=[...document.querySelectorAll('footer button')];
const cards=['立繪','Blender','VRM'];
const labels=['預繪雙表情','3D 模型預先渲染','靜態預覽'];
let active=0, smile=false, actor, pending=false;
cards.forEach((name,i)=>{
  const letter='abc'[i];
  main.insertAdjacentHTML('beforeend',`<article class="${letter}">
    <div class="room"><div class="actor">
      <img src="${letter}-0.webp" alt="Mia 聆聽"><img src="${letter}-1.webp" alt="Mia 微笑">
    </div></div><figcaption>${letter.toUpperCase()}　${name}<small>${labels[i]}</small></figcaption></article>`);
  const button=document.createElement('button');
  button.textContent=letter.toUpperCase()+' '+name;
  button.onclick=()=>select(i);
  nav.append(button);
});
const vrm=main.lastElementChild;
async function render(){
  if(!vrm.clientWidth||document.hidden){
    actor?.dispose(); actor=null;
    vrm.classList.remove('live');
    vrm.querySelector('canvas')?.remove();
    vrm.querySelector('small').textContent=labels[2];return;
  }
  if(actor||pending||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  pending=true;
  const canvas=document.createElement('canvas');
  vrm.querySelector('.actor').append(canvas);
  try{
    const {mount}=await import('./actor.js');
    actor=await mount(canvas);
    if(!canvas.isConnected){actor.dispose();actor=null;pending=false;return render()}
    actor.smile(smile);
    vrm.classList.add('live');
    vrm.querySelector('small').textContent='即時 3D · 眨眼與視線';
    canvas.addEventListener('webglcontextlost',()=>{
      vrm.classList.remove('live');
      vrm.querySelector('small').textContent=labels[2];
      actor?.dispose();actor=null;canvas.remove();
    },{once:true});
  }catch{canvas.remove()}
  finally{pending=false}
}
function select(i){
  active=(i+3)%3;
  [...main.children].forEach((el,k)=>{
    el.classList.toggle('current',active===k);
    nav.children[k].setAttribute('aria-pressed',active===k);
  });
  render();
}
moods.forEach((button,i)=>button.onclick=()=>{
  smile=!!i;main.classList.toggle('smiling',smile);
  moods.forEach((el,k)=>el.setAttribute('aria-pressed',i===k));
  actor?.smile(smile);
});
zoom.onclick=()=>{
  const close=main.classList.toggle('close');
  zoom.setAttribute('aria-pressed',close);
  zoom.textContent=close?'－ 看全景':'＋ 看近一點';
};
let start;
main.onpointerdown=e=>{start=e.clientX;main.setPointerCapture(e.pointerId)};
main.onpointerup=e=>{if(nav.clientWidth&&Math.abs(e.clientX-start)>45)select(active+Math.sign(start-e.clientX))};
document.addEventListener('visibilitychange',render);
window.addEventListener('resize',render);
select(0);
