export const TUTORIAL_MEDIA_REVISION='base-first-v34';
// Only show task-motion clips. The old video's planning/recording UI is no longer the lesson flow.
export const TUTORIAL_CHAPTERS=[{time:91,end:109,label:'Package'},{time:63,end:79,label:'Pot'},{time:49,end:63,label:'Bin'}];
export const TUTORIAL_GOALS=[{time:105,label:'Package inside'},{time:75,label:'Pot on shelf'},{time:59,label:'Bin upright'}];
/** Example footage stays separate from student designs and recordings. */
export function installTutorial({button,beforeOpen=()=>{},showInitially=false}){
 let dialog=null;
 const open=()=>{
  if(dialog?.open)return;
  beforeOpen();
  dialog=document.createElement('dialog');dialog.className='tutorial-dialog';dialog.setAttribute('aria-labelledby','tutorialTitle');
  dialog.innerHTML=`<div class="tutorial-heading"><div><span class="tutorial-kicker">EXAMPLE TASK MOTIONS</span><h2 id="tutorialTitle">Design · program · adapt</h2></div><button type="button" data-close aria-label="Close tutorial">Close</button></div><p class="tutorial-intro">Design and program the package first. Test it, then adapt a copy of that arm for the pot. Test the pot, then adapt for the bin. A test does not have to pass to move on. Each task keeps its own arm and recording.</p><div class="tutorial-player"><video playsinline preload="metadata" aria-label="Example package, pot and bin motions"><source src="media/tutorial-home-helper.mp4?v=${TUTORIAL_MEDIA_REVISION}" type="video/mp4"></video><button type="button" class="tutorial-play" data-play>Play package example</button></div><div class="tutorial-chapters" role="group" aria-label="Example task motion">${TUTORIAL_CHAPTERS.map((c,i)=>`<button type="button" data-chapter="${i}" aria-pressed="${i===0}">${c.label}</button>`).join('')}<button type="button" data-pause disabled>Pause</button></div><div class="tutorial-footer"><span data-video-status role="status">In Program, base, joint and gripper movements record automatically. Close around the object to pick it up as you program. Collisions stop blocked moves before recording; adjust a joint or the base to move clear without Undo. Opening lets the object fall and settle. The camera follows the robot from an oblique angle. Drag to orbit freely and scroll to zoom; walls and roof fade when they block your view; the blue TCP guide shows the surface below the gripper. Test to check the finished placement. These clips show example motions; your arm can be different.</span><button type="button" class="primary" data-start>Back to my robot</button></div>`;
  const video=dialog.querySelector('video'),status=dialog.querySelector('[data-video-status]'),playButton=dialog.querySelector('[data-play]'),pauseButton=dialog.querySelector('[data-pause]');
  let chapter=0;
  const play=()=>video.play().catch(()=>{status.textContent='Press Play to watch the example.';});
  const select=(index,autoplay=true)=>{
   chapter=index;const c=TUTORIAL_CHAPTERS[index];
   const seek=()=>{video.currentTime=c.time;if(autoplay)play();};
   if(video.readyState>=1)seek();else video.addEventListener('loadedmetadata',seek,{once:true});
   dialog.querySelectorAll('[data-chapter]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.chapter===index)));
   status.textContent=`${c.label} example. Your program records automatically; each task saves its own arm. The front door stays open.`;
  };
  playButton.onclick=()=>select(chapter);pauseButton.onclick=()=>video.paused?play():video.pause();
  video.addEventListener('play',()=>{playButton.hidden=true;pauseButton.disabled=false;pauseButton.textContent='Pause';});
  video.addEventListener('pause',()=>{pauseButton.textContent='Resume';});
  video.addEventListener('timeupdate',()=>{
   if(video.paused||video.currentTime<TUTORIAL_CHAPTERS[chapter].end-.08)return;
   video.pause();
   if(chapter<2)select(chapter+1);else{playButton.hidden=false;playButton.textContent='Watch examples again';chapter=0;pauseButton.disabled=true;status.textContent='Your turn: package → pot → bin. Test each program, then continue even if it needs improvement. Play all combines the three saved arms and recordings.';}
  });
  for(const b of dialog.querySelectorAll('[data-chapter]'))b.onclick=()=>select(+b.dataset.chapter);
  video.addEventListener('error',()=>{status.textContent='Example video unavailable. Close this guide to continue designing and programming.';});
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.querySelector('[data-start]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{video.pause();showInitially=false;dialog.remove();dialog=null;button?.focus({preventScroll:true});},{once:true});
  document.body.append(dialog);dialog.showModal();select(0,false);
 };
 button.onclick=open;if(showInitially)open();
 return {open,get isOpen(){return !!dialog?.open;}};
}
