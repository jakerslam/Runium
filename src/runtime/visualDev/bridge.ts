import { visualProperties, visualComputedKey } from "./properties";
import { snapVisualMovement } from "./snapping";
import { VISUAL_ATTRIBUTE, type VisualMap, type VisualRef } from "./html";

export type VisualTreeNode = { id: string; parent: string | null; key: string | null; tag: string; label: string };
export type VisualObservation = {
  key: string | null; instanceId: string; tag: string; rect: { x: number; y: number; width: number; height: number };
  viewport: { width: number; height: number; scrollX: number; scrollY: number; dpr: number };
  computed: Record<string, string>;
  box: { margin: string; padding: string; border: string };
};

/** Append only to an ephemeral srcdoc. The sandbox remains opaque to the host. */
export function visualBridgeScript(session: string, buildId: string, jsxKeys: string[] = []) {
  const config = JSON.stringify({ session, buildId, attr: VISUAL_ATTRIBUTE, properties: visualProperties, jsxKeys }).replace(/</g, "\\u003c");
  return `<script>(function(){
    const c=${config}; let enabled=false, selected=null, frame=0, restore=null, placing=false, placementGesture=null, outlines=false, outlineStyle=null;
    const originals=new Map(), invalid=new Set(), shared=new Set(c.jsxKeys), selectedSet=new Set();
    const register=el=>{const key=el.getAttribute(c.attr); if(!key)return;
      if(originals.has(key) && originals.get(key)!==el && !shared.has(key))invalid.add(key);
      else originals.set(key,el);
    };
    document.querySelectorAll("["+c.attr+"]").forEach(register);
    new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes){
      if(!(node instanceof Element))continue;
      const check=el=>{const key=el.getAttribute(c.attr);if(!key)return;
        if(!originals.has(key))register(el);else if(originals.get(key)!==el && !shared.has(key))invalid.add(key);};
      check(node);node.querySelectorAll("["+c.attr+"]").forEach(check);
    }}).observe(document.documentElement,{childList:true,subtree:true});
    const nodeIds=new WeakMap(), nodes=new Map(); let nextId=0, treeFrame=0;
    const instanceId=el=>{let id=nodeIds.get(el);if(!id){id=String(++nextId);nodeIds.set(el,id);}return id;};
    const publishTree=()=>{
      nodes.clear(); const tree=[];
      const visit=(el,parent,depth)=>{
        if(tree.length>=1000 || depth>32 || /^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT)$/.test(el.tagName))return;
        const id=instanceId(el);
        nodes.set(id,el);
        const raw=el.getAttribute(c.attr), key=raw && (originals.get(raw)===el || shared.has(raw)) && !invalid.has(raw) ? raw : null;
        const directText=el.childNodes.length===1 && el.firstChild?.nodeType===3 ? (el.textContent||"").trim().replace(/\s+/g," ").slice(0,60) : "";
        const label=el.getAttribute("aria-label") || (el.getAttribute("id") ? "#"+el.getAttribute("id") :
          (el.getAttribute("class")||"").trim().split(/\s+/)[0]) || directText;
        tree.push({id,parent,key,tag:el.tagName.toLowerCase().slice(0,80),label:label.slice(0,80)});
        for(const child of el.children)visit(child,id,depth+1);
      };
      if(document.body)for(const el of document.body.children)visit(el,null,0);
      parent.postMessage({type:"runium-visual-tree",session:c.session,buildId:c.buildId,tree},"*");
    };
    const scheduleTree=()=>{cancelAnimationFrame(treeFrame);treeFrame=requestAnimationFrame(publishTree);};
    addEventListener("DOMContentLoaded",scheduleTree);
    new MutationObserver(scheduleTree).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["id","class"]});
    scheduleTree();
    const reset=()=>{if(restore){restore();restore=null;}};
    const send=(el,kind="runium-visual-selection",extend=false)=>{
      if(!(el instanceof Element)) return;
      const r=el.getBoundingClientRect(), s=getComputedStyle(el);
      parent.postMessage({type:kind,session:c.session,buildId:c.buildId,extend,
        observation:{instanceId:instanceId(el),key:invalid.has(el.getAttribute(c.attr)) || (originals.get(el.getAttribute(c.attr))!==el && !shared.has(el.getAttribute(c.attr))) ? null : el.getAttribute(c.attr),tag:el.tagName.toLowerCase(),
        rect:{x:r.x,y:r.y,width:r.width,height:r.height},
        viewport:{width:innerWidth,height:innerHeight,scrollX,scrollY,dpr:devicePixelRatio},
        box:{margin:s.margin,padding:s.padding,border:s.border},
        computed:Object.fromEntries(c.properties.map(p=>[p.replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),s.getPropertyValue(p).slice(0,200)]))}},"*");
    };
    addEventListener("message",e=>{if(e.source===parent && e.data?.type==="runium-visual-mode" && e.data.session===c.session && e.data.buildId===c.buildId){
      enabled=e.data.enabled===true; if(!enabled){reset();selected=null;selectedSet.clear();}
      if(outlineStyle)outlineStyle.disabled=!enabled || !outlines;
    }
      if(e.source!==parent || e.data?.session!==c.session || e.data.buildId!==c.buildId)return;
      if(e.data.type==="runium-visual-reset")reset();
      if(e.data.type==="runium-visual-outlines"){
        outlines=e.data.enabled===true;
        if(!outlineStyle){outlineStyle=document.createElement("style");
          outlineStyle.textContent="["+c.attr+"]{outline:1px solid rgba(201,145,64,.48)!important;outline-offset:-1px!important}";
          document.head.append(outlineStyle);}
        outlineStyle.disabled=!enabled || !outlines;
      }
      if(e.data.type==="runium-visual-highlight-node" && enabled){
        const el=nodes.get(e.data.id);
        if(el && el.isConnected)send(el,"runium-visual-hover");
      }
      if(e.data.type==="runium-visual-reveal-node" && enabled){
        const el=nodes.get(e.data.id);
        if(el && el.isConnected){el.scrollIntoView({block:"nearest",inline:"nearest"});send(el,"runium-visual-geometry");}
      }
      if(e.data.type==="runium-visual-place"){placing=e.data.enabled===true;placementGesture=null;
        parent.postMessage({type:"runium-visual-place-ready",session:c.session,buildId:c.buildId,enabled:placing},"*");}
      if(e.data.type==="runium-visual-clear"){reset();selected=null;selectedSet.clear();}
      if(e.data.type==="runium-visual-select-node" && enabled){
        const el=nodes.get(e.data.id);
        if(el && el.isConnected){reset();selected=el; if(!e.data.extend)selectedSet.clear();
          if(e.data.extend && selectedSet.has(el))selectedSet.delete(el);else selectedSet.add(el);
          send(el,"runium-visual-selection",!!e.data.extend);
          if(!selectedSet.has(selected))selected=[...selectedSet].at(-1)||null;}
      }
      if(e.data.type==="runium-visual-select" && enabled){
        const el=originals.get(e.data.key);
        if(el && el.isConnected && !invalid.has(e.data.key)){reset();selected=el;selectedSet.clear();selectedSet.add(el);send(el);}
      }
      if(e.data.type==="runium-visual-try" && enabled && (selected instanceof HTMLElement || selected instanceof SVGElement) && selected.getAttribute(c.attr)===e.data.key){
        reset(); const r=e.data.request;
        const ids=Array.isArray(e.data.instanceIds) ? e.data.instanceIds.slice(0,50) : [];
        const elements=ids.length ? [...selectedSet].filter(el=>el.isConnected && ids.includes(instanceId(el)) && el.getAttribute(c.attr)) : [selected];
        const restores=[];
        for(const el of elements){
          if(!(el instanceof HTMLElement || el instanceof SVGElement))continue;
          if(r?.kind==="text" && el.childNodes.length===1 && el.firstChild?.nodeType===3 && typeof r.value==="string" && r.value.length<=10000){
            const old=el.textContent;el.textContent=r.value;restores.push(()=>{el.textContent=old;});
          } else if(r?.kind==="attribute" && ["title","aria-label","class"].includes(r.name) && (r.value===null || typeof r.value==="string" && r.value.length<=1000)){
            const old=el.getAttribute(r.name);
            if(r.value===null)el.removeAttribute(r.name);else el.setAttribute(r.name,r.value);
            restores.push(()=>{if(old===null)el.removeAttribute(r.name);else el.setAttribute(r.name,old);});
          } else if(r?.kind==="svg" && el instanceof SVGElement &&
            ["x","y","width","height","rx","ry","cx","cy","r","x1","y1","x2","y2","fill","stroke","stroke-width","opacity","transform","points","d","viewBox","font-size"].includes(r.name) &&
            typeof r.value==="string" && r.value.length<=1000){
            const old=el.getAttribute(r.name);el.setAttribute(r.name,r.value);
            restores.push(()=>{if(old===null)el.removeAttribute(r.name);else el.setAttribute(r.name,old);});
          } else if(r?.kind==="dimensions" && typeof r.width==="string" && typeof r.height==="string" &&
            CSS.supports("width",r.width) && CSS.supports("height",r.height)){
            const old=el.getAttribute("style");el.style.width=r.width;el.style.height=r.height;
            restores.push(()=>{if(old===null)el.removeAttribute("style");else el.setAttribute("style",old);});
          } else if(r?.kind==="layout" && Array.isArray(r.changes) && r.changes.length>0 && r.changes.length<=6 &&
            r.changes.every(c=>c && ["display","flex-direction","width","height","grid-template-columns","grid-template-rows"].includes(c.property) &&
              typeof c.value==="string" && c.value.length<=150 && CSS.supports(c.property,c.value))){
            const old=el.getAttribute("style");for(const c of r.changes)el.style.setProperty(c.property,c.value);
            restores.push(()=>{if(old===null)el.removeAttribute("style");else el.setAttribute("style",old);});
          } else if((r?.kind==="css" || r?.kind==="inline") && c.properties.includes(r.property) && typeof r.value==="string" && r.value.length<=150 && CSS.supports(r.property,r.value)){
            const old=el.getAttribute("style");el.style.setProperty(r.property,r.value);
            restores.push(()=>{if(old===null)el.removeAttribute("style");else el.setAttribute("style",old);});
          }
        }
        restore=()=>restores.forEach(fn=>fn());
        requestAnimationFrame(()=>{for(const el of elements)if(el?.isConnected)send(el,"runium-visual-geometry");});
      }
    });
    document.addEventListener("keydown",e=>{
      if(!enabled || !e.isTrusted || !(e.target instanceof Element) || e.target.matches("input,textarea,select,[contenteditable]"))return;
      if(placing && e.key==="Escape"){
        placing=false;placementGesture=null;e.preventDefault();e.stopImmediatePropagation();
        parent.postMessage({type:"runium-visual-shortcut",session:c.session,buildId:c.buildId,key:"Escape"},"*");return;
      }
      if(selected && (e.key==="Escape" || ((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="a"))){
        e.preventDefault();e.stopImmediatePropagation();
        if(e.key==="Escape"){reset();selected=null;selectedSet.clear();parent.postMessage({type:"runium-visual-shortcut",session:c.session,buildId:c.buildId,key:"Escape"},"*");}
        else {const hits=[...document.querySelectorAll("["+c.attr+"]")].filter(el=>!invalid.has(el.getAttribute(c.attr))).slice(0,50);
          selectedSet.clear();hits.forEach((el,i)=>{selectedSet.add(el);selected=el;send(el,"runium-visual-selection",i>0);});}
        return;
      }
      if(selected && (e.key==="Tab" || e.key==="Enter")){
        const all=[...document.querySelectorAll("["+c.attr+"]")].filter(el=>!invalid.has(el.getAttribute(c.attr)));
        let next;
        if(e.key==="Tab"){const i=all.indexOf(selected);next=all[(i+(e.shiftKey?-1:1)+all.length)%all.length];}
        else if(e.shiftKey)next=selected.parentElement?.closest("["+c.attr+"]");
        else next=selected.querySelector("["+c.attr+"]");
        if(next){e.preventDefault();reset();selected=next;selectedSet.clear();selectedSet.add(next);send(next);}return;
      }
      if(e.key==="Delete" || e.key==="Backspace" || ((e.metaKey||e.ctrlKey)&&["d","c","v"].includes(e.key.toLowerCase())) || (e.altKey&&["ArrowUp","ArrowDown"].includes(e.key))){
        e.preventDefault();
        parent.postMessage({type:"runium-visual-shortcut",session:c.session,buildId:c.buildId,key:e.key,metaKey:e.metaKey,ctrlKey:e.ctrlKey,altKey:e.altKey},"*");
      }
    },true);
    let gesture=null, suppressClick=false;
    const snapMovement = ${snapVisualMovement.toString()};
    const snapped=(g,x,y,disabled)=>snapMovement(g.rect,g.peers,x-g.x,y-g.y,disabled);
    const guide=guides=>parent.postMessage({type:"runium-visual-guides",session:c.session,buildId:c.buildId,guides},"*");
    document.addEventListener("pointerdown",e=>{
      if(!enabled || !e.isTrusted || e.button!==0 || !(e.target instanceof Element))return;
      if(placing){
        const el=e.target.closest("["+c.attr+"]"), key=el?.getAttribute(c.attr);
        if(!key && e.target!==document.body && e.target!==document.documentElement)return;
        if(key && (invalid.has(key) || !(originals.get(key)===el || shared.has(key))))return;
        e.preventDefault();placementGesture={x:e.clientX,y:e.clientY,key:key||null};return;
      }
      suppressClick=false;
      const el=e.target.closest("["+c.attr+"]") || e.target;
      // Snapshot peers only when dragging a selected, movable element. Ordinary
      // selection and marquee gestures do not need to measure sibling geometry.
      const style=el===selected ? getComputedStyle(el) : null;
      const movable=!!style && ["absolute","fixed","relative"].includes(style.position) && style.translate==="none";
      const parent=el.parentElement;
      const peers=movable && parent && !e.shiftKey ? [parent,...[...parent.children].filter(item=>item!==el)].slice(0,100).map(item=>item.getBoundingClientRect()) : [];
      gesture={x:e.clientX,y:e.clientY,el,rect:el.getBoundingClientRect(),peers,movable,marquee:e.shiftKey, moved:false};
    },true);
    document.addEventListener("pointermove",e=>{
      if(placing && placementGesture){
        const g=placementGesture;
        parent.postMessage({type:"runium-visual-placement-box",session:c.session,buildId:c.buildId,
          box:{x:Math.min(g.x,e.clientX),y:Math.min(g.y,e.clientY),width:Math.abs(e.clientX-g.x),height:Math.abs(e.clientY-g.y)}},"*");
        return;
      }
      if(!gesture || !enabled)return;
      if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>5)gesture.moved=true;
      if(gesture.moved && !gesture.marquee && gesture.el===selected && (selected instanceof HTMLElement || selected instanceof SVGElement)){
        if(gesture.movable){
          if(!restore){const el=selected, old=el.getAttribute("style");restore=()=>{if(old===null)el.removeAttribute("style");else el.setAttribute("style",old);};}
          const snap=snapped(gesture,e.clientX,e.clientY,e.altKey);
          selected.style.translate=snap.dx+"px "+snap.dy+"px";guide(snap.guides);
        }
      }
    },true);
    document.addEventListener("pointerup",e=>{
      if(placing && placementGesture){
        const g=placementGesture;placementGesture=null;placing=false;suppressClick=true;
        const width=Math.abs(e.clientX-g.x),height=Math.abs(e.clientY-g.y);
        parent.postMessage({type:"runium-visual-placement",session:c.session,buildId:c.buildId,key:g.key,
          size:width>=8 && height>=8 ? {width:Math.round(width),height:Math.round(height)} : null},"*");
        return;
      }
      if(!gesture)return; const g=gesture; gesture=null;
      if(!g.moved || !enabled)return;
      suppressClick=true;
      const snap=snapped(g,e.clientX,e.clientY,e.altKey), dx=snap.dx,dy=snap.dy;guide([]);
      if(g.marquee){
        const left=Math.min(g.x,e.clientX),right=Math.max(g.x,e.clientX),top=Math.min(g.y,e.clientY),bottom=Math.max(g.y,e.clientY);
        const hits=[...document.querySelectorAll("["+c.attr+"]")].filter(el=>{
          const r=el.getBoundingClientRect(), key=el.getAttribute(c.attr);
          return key && !invalid.has(key) && r.width>0 && r.height>0 && r.left>=left && r.right<=right && r.top>=top && r.bottom<=bottom;
        }).slice(0,50);
        selectedSet.clear(); hits.forEach((el,i)=>{selectedSet.add(el);selected=el;send(el,"runium-visual-selection",i>0);});
      } else {
        const key=g.el.getAttribute(c.attr), target=document.elementFromPoint(e.clientX,e.clientY)?.closest("["+c.attr+"]");
        if(key)parent.postMessage({type:"runium-visual-drag",session:c.session,buildId:c.buildId,key,dx,dy,target:target?.getAttribute(c.attr)||null},"*");
        reset();
      }
    },true);
    document.addEventListener("pointercancel",()=>{gesture=null;placementGesture=null;reset();guide([]);},true);
    document.addEventListener("click",e=>{
      if(!enabled || !e.isTrusted)return;
      e.preventDefault();e.stopImmediatePropagation(); if(suppressClick){suppressClick=false;return;}
      reset();selected=e.target instanceof Element ? e.target.closest("["+c.attr+"]") || e.target : e.target;
      const extend=e.shiftKey || e.metaKey || e.ctrlKey;
      if(!extend)selectedSet.clear();
      if(extend && selectedSet.has(selected))selectedSet.delete(selected);else selectedSet.add(selected);
      send(selected,"runium-visual-selection",extend);
      if(!selectedSet.has(selected))selected=[...selectedSet].at(-1)||null;
    },true);
    let editing=null;
    document.addEventListener("dblclick",e=>{
      if(!enabled || !e.isTrusted || !(e.target instanceof HTMLElement))return;
      const el=e.target, key=el.getAttribute(c.attr);
      if(!key || invalid.has(key) || !(originals.get(key)===el || shared.has(key)) ||
        el.childNodes.length!==1 || el.firstChild?.nodeType!==3 || el.matches("input,textarea,select,button"))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(editing)editing(false);
      reset(); selected=el;selectedSet.clear();selectedSet.add(el);send(el);
      const old=el.textContent||"", editable=el.getAttribute("contenteditable");
      el.setAttribute("contenteditable","plaintext-only");el.focus();
      const range=document.createRange();range.selectNodeContents(el);
      const selection=getSelection();selection?.removeAllRanges();selection?.addRange(range);
      const finish=commit=>{
        if(editing!==finish)return;
        editing=null;
        const value=el.textContent||"";
        el.textContent=old;
        if(editable===null)el.removeAttribute("contenteditable");else el.setAttribute("contenteditable",editable);
        el.removeEventListener("blur",blur);el.removeEventListener("keydown",keyDown,true);
        if(commit && value!==old && value.length<=10000)parent.postMessage({
          type:"runium-visual-text",session:c.session,buildId:c.buildId,key,value
        },"*");
      };
      const blur=()=>finish(true);
      const keyDown=event=>{
        if(event.key==="Escape" || event.key==="Enter" && !event.shiftKey){
          event.preventDefault();event.stopImmediatePropagation();finish(event.key==="Enter");el.blur();
        }
      };
      editing=finish;el.addEventListener("blur",blur);el.addEventListener("keydown",keyDown,true);
    },true);
    addEventListener("message",e=>{
      if(e.source!==parent || e.data?.session!==c.session || e.data.buildId!==c.buildId || e.data.type!=="runium-visual-select-all" || !enabled)return;
      const hits=[...document.querySelectorAll("["+c.attr+"]")].filter(el=>!invalid.has(el.getAttribute(c.attr))).slice(0,50);
      selectedSet.clear();hits.forEach((el,i)=>{selectedSet.add(el);selected=el;send(el,"runium-visual-selection",i>0);});
    });
    let hover=null, hoverFrame=0;
    document.addEventListener("pointermove",e=>{if(!enabled || e.target===hover)return; hover=e.target;
      cancelAnimationFrame(hoverFrame);hoverFrame=requestAnimationFrame(()=>send(hover,"runium-visual-hover"));},true);
    const refresh=()=>{if(gesture){gesture=null;reset();guide([]);}if(!enabled||!selected)return; cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{for(const el of selectedSet)if(el.isConnected)send(el,"runium-visual-geometry");});};
    addEventListener("scroll",refresh,true);addEventListener("resize",refresh);
  })();</script>`;
}

export function readVisualObservation(event: MessageEvent, frame: Window | null, session: string, buildId: string, map: VisualMap, revision: string): { observation: VisualObservation; ref: VisualRef | null } | null {
  const d = event.data;
  if (!frame || event.source !== frame || !d || !["runium-visual-selection", "runium-visual-hover", "runium-visual-geometry"].includes(d.type) || d.session !== session || d.buildId !== buildId) return null;
  const o = d.observation;
  if (!o || typeof o.instanceId !== "string" || !/^\d{1,12}$/.test(o.instanceId) || typeof o.tag !== "string" || o.tag.length > 80 || !(o.key === null || typeof o.key === "string" && /^\d{1,8}$/.test(o.key))) return null;
  const numbers = (obj: unknown, keys: string[]) => !!obj && typeof obj === "object" && keys.every(k => Number.isFinite((obj as Record<string, unknown>)[k]) && Math.abs((obj as Record<string, number>)[k]!) <= 1e8);
  if (!numbers(o.rect, ["x","y","width","height"]) || !numbers(o.viewport, ["width","height","scrollX","scrollY","dpr"])) return null;
  if (!o.box || ["margin", "padding", "border"].some(key => typeof o.box[key] !== "string" || o.box[key].length > 200)) return null;
  const computed: Record<string,string> = {};
  for (const key of visualProperties.map(visualComputedKey)) {
    if (typeof o.computed?.[key] !== "string" || o.computed[key].length > 200) return null;
    computed[key] = o.computed[key];
  }
  const ref = o.key === null ? null : map.refs.get(o.key) ?? null;
  if (ref && (ref.buildId !== buildId || ref.revision !== revision || ref.tag !== o.tag)) return null;
  return { observation: { key: ref?.key ?? null, instanceId: o.instanceId, tag: o.tag, rect: { x:o.rect.x,y:o.rect.y,width:o.rect.width,height:o.rect.height }, viewport: { width:o.viewport.width,height:o.viewport.height,scrollX:o.viewport.scrollX,scrollY:o.viewport.scrollY,dpr:o.viewport.dpr }, computed, box: { margin: String(o.box?.margin ?? "").slice(0, 200), padding: String(o.box?.padding ?? "").slice(0, 200), border: String(o.box?.border ?? "").slice(0, 200) } }, ref };
}

export function readVisualTree(event: MessageEvent, frame: Window | null, session: string, buildId: string): VisualTreeNode[] | null {
  const data = event.data;
  if (!frame || event.source !== frame || data?.type !== "runium-visual-tree" || data.session !== session || data.buildId !== buildId ||
    !Array.isArray(data.tree) || data.tree.length > 1000) return null;
  const seen = new Set<string>();
  const result: VisualTreeNode[] = [];
  for (const node of data.tree) {
    if (!node || typeof node.id !== "string" || !/^\d{1,12}$/.test(node.id) || seen.has(node.id) ||
      !(node.parent === null || typeof node.parent === "string" && seen.has(node.parent)) ||
      !(node.key === null || typeof node.key === "string" && /^\d{1,8}$/.test(node.key)) ||
      typeof node.tag !== "string" || !/^[a-z][a-z0-9:-]{0,79}$/.test(node.tag) ||
      typeof node.label !== "string" || node.label.length > 80) return null;
    seen.add(node.id);
    result.push({ id: node.id, parent: node.parent, key: node.key, tag: node.tag, label: node.label });
  }
  return result;
}
