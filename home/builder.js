import {armGuidance} from './student-guidance.js';
import {makePart} from '../studio/hand-cad.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const display = value => String(Number(Number(value).toFixed(2)));
const copy = value => JSON.parse(JSON.stringify(value));
const clampIndex = (index, count) => Math.max(0, Math.min(count - 1, Number.isInteger(index) ? index : 0));
const shapeNames = {box:'Block',wedge:'Ramp',cylinder:'Cylinder',ring:'Ring'};
const movements = [['x','Bend forward'],['y','Turn'],['z','Bend sideways']];

/** Numeric changes are committed as a whole, never one intermediate keystroke at a time. */
export function readBuilderNumber(raw, min, max, label = 'Value') {
  const value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  if (!Number.isFinite(value) || value < min || value > max) {
    return {ok:false,message:`${label}: enter ${min}–${max}.`};
  }
  return {ok:true,value};
}

export function newBuilderJoint(index) {
  const starters = [
    {axis:'x',length:70,angle:60,name:'Shoulder'},
    {axis:'x',length:55,angle:-45,name:'Elbow'},
    {axis:'x',length:25,angle:-15,name:'Wrist'},
  ];
  return {id:crypto.randomUUID(),name:`Link ${index + 1}`,axis:'x',length:45,angle:0,min:-180,max:180,width:[22,18,14,12][index]||12,...(starters[index] || {})};
}

export function newBuilderPart(type) {
  const part = makePart(type,crypto.randomUUID());
  part.size = type === 'ring' ? [14,24,4] : [12,24,4];
  part.position = [0,10 + part.size[1] / 2,part.size[2] / 2];
  return part;
}

function selection(kind, index, count, name) {
  return `<div class="builder-selection selection-row" aria-label="Choose a ${kind}">
    <button type="button" data-select-offset="-1" aria-label="Previous ${kind}" ${index <= 0 ? 'disabled' : ''}>Previous</button>
    <span class="builder-selection-label" aria-live="polite"><strong>${escape(name)}</strong> <small>${index + 1} of ${count}</small></span>
    <button type="button" data-select-offset="1" aria-label="Next ${kind}" ${index >= count - 1 ? 'disabled' : ''}>Next</button>
  </div>`;
}

function numberField(key, label, value, min, max, unit = '', withSlider = false) {
  const id = `builder-${key}`;
  return `<label class="form-control builder-field" for="${id}"><span>${escape(label)}${unit ? ` <small>${escape(unit)}</small>` : ''}</span>
    <input id="${id}" data-number="${key}" type="number" inputmode="decimal" min="${min}" max="${max}" step="0.1" value="${display(value)}" aria-describedby="builderMessage">
    ${withSlider ? `<input data-range="${key}" type="range" min="${min}" max="${max}" step="1" value="${value}" aria-label="${escape(label)} slider">` : ''}
  </label>`;
}

function feedback(defaultMessage = '', stateClass = '') {
  return `<p id="builderMessage" class="${defaultMessage ? `builder-status ${stateClass}` : 'builder-message stage-error'}" data-resting-message="${escape(defaultMessage)}" role="status" aria-live="polite">${escape(defaultMessage)}</p>`;
}

function bindNumber(container, key, value, min, max, label, apply, preview) {
  const input = container.querySelector(`[data-number="${key}"]`);
  if (!input) return;
  const range = container.querySelector(`[data-range="${key}"]`);
  let acceptedValue = value;
  let lastHandledDisplay = input.value;
  const commit = raw => {
    // Browsers can emit change then blur, while touch/automation may emit only
    // blur. Handle either path once, including a rejected value restored below.
    if (raw === lastHandledDisplay) return;
    const result = readBuilderNumber(raw,min,max,label);
    const message = container.querySelector('#builderMessage');
    if (!result.ok) {
      input.value = display(acceptedValue);
      lastHandledDisplay = input.value;
      if (range) range.value = acceptedValue;
      input.setAttribute('aria-invalid','true');
      if (message) {message.textContent = `${result.message} Kept ${display(acceptedValue)}.`;message.classList.add('bad');}
      return;
    }
    input.setAttribute('aria-invalid','false');
    if (message) {message.textContent = message.dataset.restingMessage || '';message.classList.remove('bad');}
    input.value = display(result.value);
    lastHandledDisplay = input.value;
    if (range) range.value = result.value;
    const changed = result.value !== acceptedValue;
    acceptedValue = result.value;
    if (changed) apply(result.value);
  };
  input.addEventListener('input',() => {lastHandledDisplay = null;});
  input.addEventListener('change',() => commit(input.value));
  input.addEventListener('blur',() => commit(input.value));
  input.addEventListener('keydown',event => {
    if (event.key === 'Enter') {event.preventDefault();commit(input.value);input.blur();}
    if (event.key === 'Escape') {
      input.value = display(acceptedValue);lastHandledDisplay = input.value;
      if (range) range.value = acceptedValue;
      input.setAttribute('aria-invalid','false');
      const message = container.querySelector('#builderMessage');
      if (message) {message.textContent = message.dataset.restingMessage || '';message.classList.remove('bad');}
      input.blur();
    }
  });
  if (range) {
    range.addEventListener('input',() => {input.value = range.value;lastHandledDisplay = null;preview?.(+range.value);});
    range.addEventListener('change',() => commit(range.value));
    range.addEventListener('blur',() => commit(range.value));
  }
}

function bindSelection(container, options, kind, index) {
  container.querySelectorAll('[data-select-offset]').forEach(button => {
    button.onclick = () => options.onSelect?.(kind,index + Number(button.dataset.selectOffset));
  });
}

function renderBase(container, options) {
  const selected = options.baseChosen === true ? options.design.base?.driveType : null;
  container.innerHTML = `<div class="builder-base builder-content">
    <div class="choice-row base-choices" role="group" aria-label="Choose wheels">
      <button type="button" class="choice-card ${selected === 'wheels' ? 'active' : ''}" data-base="wheels" aria-pressed="${selected === 'wheels'}"><strong>Driving wheels</strong><span>Drive forward and back. Turn to change direction.</span></button>
      <button type="button" class="choice-card ${selected === 'omni' ? 'active' : ''}" data-base="omni" aria-pressed="${selected === 'omni'}"><strong>Omni wheels</strong><span>Also slide sideways, keeping your tool facing the object.</span></button>
    </div>

  </div>`;
  container.querySelectorAll('[data-base]').forEach(button => {
    button.onclick = () => {
      options.onChange(design => {design.base = {...design.base,mobile:true,profile:'standard',driveType:button.dataset.base};});
      options.onFocus?.('placement');
    };
  });
}

function renderArm(container, options) {
  const {design} = options, index = clampIndex(options.selectedJoint,design.joints.length);
  const joint = design.joints[index];
  container.innerHTML = `<div class="builder-arm builder-content">
    ${joint ? selection('link',index,design.joints.length,`Link ${index + 1}`) : '<div class="empty-arm-guide"><strong>Your base is ready.</strong><p>Add a link, choose how its joint moves, then adjust its length and angle.</p><span>The gripper attaches to the end of your arm.</span></div>'}
    ${joint ? `<div class="choice-row three movement-choices" role="group" aria-label="Joint movement">${movements.map(([axis,name]) => `<button type="button" data-axis="${axis}" class="${joint.axis === axis ? 'active' : ''}" aria-pressed="${joint.axis === axis}">${name}</button>`).join('')}</div>
    <div class="smallgrid builder-sliders">
      ${numberField('length','Length',joint.length,10,220,'cm',true)}
      ${numberField('angle','Joint angle',joint.angle,joint.min,joint.max,'°',true)}
    </div>` : ''}
    <div class="builder-actions choice-row three">
      <button type="button" data-action="add-link" class="${!joint?'primary':''}">${joint?'Add link':'Add first link'}</button>
      <button type="button" data-action="delete-link" class="danger" ${joint ? '' : 'disabled'}>Delete link</button>
      <button type="button" data-action="undo" ${options.canUndo ? '' : 'disabled'}>Undo</button>
    </div>${feedback(armGuidance(design.joints))}
  </div>`;
  bindSelection(container,options,'joint',index);
  container.querySelector('[data-action="add-link"]').onclick = () => {
    const nextIndex = design.joints.length;
    options.onChange(current => current.joints.push(newBuilderJoint(nextIndex)));
    options.onSelect?.('joint',nextIndex);options.onFocus?.('robot');
  };
  container.querySelector('[data-action="delete-link"]').onclick = () => {
    if (!joint) return;
    options.onChange(current => current.joints.splice(index,1));
    options.onSelect?.('joint',Math.max(0,index - 1));
  };
  container.querySelector('[data-action="undo"]').onclick = () => options.onUndo?.();
  if (!joint) return;
  container.querySelectorAll('[data-axis]').forEach(button => {
    button.onclick = () => options.onChange(current => {current.joints[index].axis = button.dataset.axis;});
  });
  bindNumber(container,'length',joint.length,10,220,'Length',value => options.onChange(current => {current.joints[index].length = value;}),value=>options.onPreview?.('length',value));
  bindNumber(container,'angle',joint.angle,joint.min,joint.max,'Movement angle',value => options.onChange(current => {current.joints[index].angle = value;}),value=>options.onPreview?.('angle',value));
}

function toolStatus(design, handData) {
  if (!design.parts.length) return 'Add a shape joined to the plate.';
  if (!handData) return 'Checking shape connections…';
  if (handData.valid) return 'Connected: one solid tool.';
  return handData.hasDesign === false ? 'Add a solid shape beyond the plate.' : 'Disconnected: overlap solid shapes. Undo if a cut split the tool.';
}

function renderTool(container, options) {
  const {design} = options, index = clampIndex(options.selectedPart,design.parts.length), part = design.parts[index];
  const mode = part && ['shape','move','size','rotate'].includes(options.toolMode) ? options.toolMode : 'shape';
  let controls = '';
  if (mode === 'shape') {
    controls = `<div class="shape-palette choice-row four" role="group" aria-label="Add a shape">${Object.entries(shapeNames).map(([type,name]) => `<button type="button" data-add-shape="${type}" aria-label="Add ${name}">${name}</button>`).join('')}</div>
    ${part ? `<div class="choice-row three shape-operation" role="group" aria-label="Shape purpose"><button type="button" data-operation="add" class="${part.operation !== 'cut' ? 'active' : ''}" aria-pressed="${part.operation !== 'cut'}">Solid</button><button type="button" data-operation="cut" class="${part.operation === 'cut' ? 'active' : ''}" aria-pressed="${part.operation === 'cut'}">Cut a hole</button><button type="button" data-action="duplicate-shape">Duplicate</button></div>` : ''}`;
  } else if (mode === 'move') {
    controls = `<div class="smallgrid three builder-vectors">${numberField('x','Left / right',part.position[0],-150,150,'cm')}${numberField('y','Forward / back',part.position[1],-100,220,'cm')}${numberField('z','Up / down',part.position[2],-100,150,'cm')}</div>`;
  } else if (mode === 'size') {
    const min = part.type === 'ring' ? 10 : 1;
    controls = `<div class="smallgrid three builder-vectors">${numberField('w','Width',part.size[0],min,220,'cm')}${numberField('d','Length',part.size[1],min,220,'cm')}${numberField('h','Thickness',part.size[2],1,220,'cm')}</div>`;
  } else {
    controls = `<div class="smallgrid three builder-vectors">${numberField('rx','Tilt forward',part.rotation[0],-180,180,'°')}${numberField('ry','Tilt sideways',part.rotation[1],-180,180,'°')}${numberField('rz','Turn flat',part.rotation[2],-180,180,'°')}</div>`;
  }
  container.innerHTML = `<div class="builder-tool builder-content" data-tool-mode="${mode}">
    ${part ? selection('shape',index,design.parts.length,shapeNames[part.type] || 'Shape') : ''}
    <div class="builder-tabs choice-row" role="group" aria-label="Tool editing step">${[['shape','Shapes'],['move','Move'],['size','Size'],['rotate','Turn']].map(([key,name]) => `<button type="button" data-tool-mode="${key}" class="${mode === key ? 'active' : ''}" aria-pressed="${mode === key}" ${!part && key !== 'shape' ? 'disabled' : ''}>${name}</button>`).join('')}</div>
    <div class="builder-properties builder-section">${controls}</div>
    <div class="builder-actions choice-row"><button type="button" data-action="delete-shape" class="danger" ${part ? '' : 'disabled'}>Delete shape</button><button type="button" data-action="undo" ${options.canUndo ? '' : 'disabled'}>Undo</button></div>
    ${feedback(toolStatus(design,options.handData),handDataClass(options.handData))}
  </div>`;
  bindSelection(container,options,'part',index);
  container.querySelectorAll('button[data-tool-mode]').forEach(button => {button.onclick = () => options.onToolMode?.(button.dataset.toolMode);});
  container.querySelectorAll('[data-add-shape]').forEach(button => {
    button.onclick = () => {
      const nextIndex = design.parts.length;
      options.onChange(current => current.parts.push(newBuilderPart(button.dataset.addShape)));
      options.onSelect?.('part',nextIndex);options.onFocus?.('tool');
    };
  });
  container.querySelector('[data-action="delete-shape"]').onclick = () => {
    if (!part) return;
    options.onChange(current => current.parts.splice(index,1));
    options.onSelect?.('part',Math.max(0,index - 1));
  };
  container.querySelector('[data-action="undo"]').onclick = () => options.onUndo?.();
  if (!part) return;
  container.querySelectorAll('[data-operation]').forEach(button => {button.onclick = () => options.onChange(current => {current.parts[index].operation = button.dataset.operation;});});
  const duplicate = container.querySelector('[data-action="duplicate-shape"]');
  if (duplicate) duplicate.onclick = () => {
    const nextIndex = design.parts.length;
    options.onChange(current => {const next = copy(current.parts[index]);next.id = crypto.randomUUID();next.position[0] = Math.min(150,next.position[0] + 6);current.parts.push(next);});
    options.onSelect?.('part',nextIndex);
  };
  const fields = mode === 'move' ? [['x','position',0,-150,150,'Left / right'],['y','position',1,-100,220,'Forward / back'],['z','position',2,-100,150,'Up / down']]
    : mode === 'size' ? [['w','size',0,part.type === 'ring' ? 10 : 1,220,'Width'],['d','size',1,part.type === 'ring' ? 10 : 1,220,'Length'],['h','size',2,1,220,'Thickness']]
    : mode === 'rotate' ? [['rx','rotation',0,-180,180,'Tilt forward'],['ry','rotation',1,-180,180,'Tilt sideways'],['rz','rotation',2,-180,180,'Turn flat']] : [];
  fields.forEach(([key,vector,axis,min,max,label]) => bindNumber(container,key,part[vector][axis],min,max,label,value => options.onChange(current => {current.parts[index][vector][axis] = value;})));
}

function handDataClass(data) {return data ? data.valid ? 'valid' : 'invalid' : 'pending';}

/** The owning app owns snapshots, selection, rendering and geometry rebuilding. */
export function renderBuilder(container, options) {
  if (!container || !options?.design || typeof options.onChange !== 'function') throw new Error('The robot builder needs a container, design and change handler.');
  if (options.mode === 'base') renderBase(container,options);
  else if (options.mode === 'arm') renderArm(container,options);
  else if (options.mode === 'tool') renderTool(container,options);
  else throw new Error('Choose the base, arm or tool building step.');
}
