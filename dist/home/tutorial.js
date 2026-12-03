export const TUTORIAL_MEDIA_REVISION='base-first-v34';
export const TUTORIAL_GOALS=[{time:6,label:'Bin upright'},{time:12,label:'Pot on shelf'},{time:18,label:'Package inside'}];
export const TUTORIAL_CHAPTERS=[{time:0,label:'Tasks'},{time:21,label:'Design'},{time:39,label:'Record'},{time:49,label:'Run tasks'}];
/** The demonstration is separate from the student's design and recorded work. */
export function installTutorial({button,beforeOpen=()=>{},showInitially=false}){
 let dialog=null;
 const open=()=>{
  if(dialog?.open)return;
  beforeOpen();
  dialog=document.createElement('dialog');dialog.className='tutorial-dialog';dialog.setAttribute('aria-labelledby','tutorialTitle');
  dialog.innerHTML=`<div class="tutorial-heading"><div><span class="tutorial-kicker">EXAMPLE ROBOT · 1 MIN 58 SEC</span><h2 id="tutorialTitle">Watch the example robot</h2></div><button type="button" data-close aria-label="Close tutorial">Close</button></div><p class="tutorial-intro">Watch a working example, including each finished placement. Your own design starts with only the base; add links, check all three tasks, then program it.</p><div class="tutorial-player"><video controls playsinline preload="metadata" poster="media/tutorial-home-helper-poster.jpg?v=${TUTORIAL_MEDIA_REVISION}" aria-label="Home Helper Lab example robot: see the goals, design one arm, record and test"><source src="media/tutorial-home-helper.mp4?v=${TUTORIAL_MEDIA_REVISION}" type="video/mp4"><track kind="captions" src="media/tutorial-home-helper.vtt?v=${TUTORIAL_MEDIA_REVISION}" srclang="en" label="English"><p><a href="media/tutorial-home-helper.mp4?v=${TUTORIAL_MEDIA_REVISION}">Watch the tutorial video</a></p></video><button type="button" class="tutorial-play" data-play>Play walkthrough</button></div><div class="tutorial-chapters" role="group" aria-label="Jump to a part of the video">${TUTORIAL_CHAPTERS.map(c=>`<button type="button" data-time="${c.time}">${c.label}</button>`).join('')}</div><div class="tutorial-chapters tutorial-goals" role="group" aria-label="See each finished task"><span style="align-self:center;font-weight:600">See the goal:</span>${TUTORIAL_GOALS.map(c=>`<button type="button" data-goal-time="${c.time}">${c.label}</button>`).join('')}</div><div class="tutorial-footer"><span data-video-status role="status">Press Play. Captions are built in; no sound needed. Different arm designs can work.</span><button type="button" class="primary" data-start>${showInitially?'Start task briefing':'Back to my robot'}</button></div>`;
  const video=dialog.querySelector('video'),status=dialog.querySelector('[data-video-status]');
  const playButton=dialog.querySelector('[data-play]');
  const play=()=>video.play().catch(()=>{status.textContent='Press Play on the video to continue.';});
  playButton.onclick=play;video.addEventListener('play',()=>{playButton.hidden=true;});
  for(const chapter of dialog.querySelectorAll('[data-time]'))chapter.onclick=()=>{const seek=()=>{video.currentTime=Number(chapter.dataset.time);play();};if(video.readyState>=1)seek();else video.addEventListener('loadedmetadata',seek,{once:true});};
  for(const goal of dialog.querySelectorAll('[data-goal-time]'))goal.onclick=()=>{const seek=()=>{video.pause();video.currentTime=Number(goal.dataset.goalTime)+1;playButton.hidden=true;status.textContent=`${goal.textContent}: this is where the object needs to finish. Press Play to continue.`;};if(video.readyState>=1)seek();else video.addEventListener('loadedmetadata',seek,{once:true});};
  video.addEventListener('error',()=>{status.replaceChildren();status.append('Video unavailable. You can start planning or ');const link=document.createElement('a');link.href=`media/tutorial-home-helper.mp4?v=${TUTORIAL_MEDIA_REVISION}`;link.textContent='open the video';status.append(link);});
  video.addEventListener('ended',()=>{playButton.hidden=false;playButton.textContent='Watch again';status.textContent='Your turn: start with the base, add your arm links, then program and test all three tasks.';dialog.querySelector('[data-start]').focus();});
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.querySelector('[data-start]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{video.pause();showInitially=false;dialog.remove();dialog=null;button?.focus({preventScroll:true});},{once:true});
  document.body.append(dialog);dialog.showModal();
 };
 button.onclick=open;
 if(showInitially)open();
 return {open,get isOpen(){return !!dialog?.open;}};
}
