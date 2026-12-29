import { VISUAL_ATTRIBUTE, type VisualMap, type VisualRef } from "./html";

export type VisualObservation = {
  key: string | null; tag: string; additive?: boolean; text?: string; rect: { x: number; y: number; width: number; height: number };
  viewport: { width: number; height: number; scrollX: number; scrollY: number; dpr: number };
  computed: Record<string, string>;
  box: { margin: string; padding: string; border: string };
};

/** Append only to an ephemeral srcdoc. The sandbox remains opaque to the host. */
export function visualBridgeScript(session: string, buildId: string) {
  const config = JSON.stringify({ session, buildId, attr: VISUAL_ATTRIBUTE }).replace(/</g, "\\u003c");
  return `<script>(function(){
    const c=${config}; let enabled=false, selected=null, frame=0, restore=null;
    const reset=()=>{if(restore){restore();restore=null;}};
    const send=(el,kind="runium-visual-selection",additive=false)=>{
      if(!(el instanceof Element)) return;
      const r=el.getBoundingClientRect(), s=getComputedStyle(el);
      parent.postMessage({type:kind,session:c.session,buildId:c.buildId,
        observation:{key:el.getAttribute(c.attr),tag:el.tagName.toLowerCase(),additive,text:(el.textContent||"").slice(0,10000),
        rect:{x:r.x,y:r.y,width:r.width,height:r.height},
        viewport:{width:innerWidth,height:innerHeight,scrollX,scrollY,dpr:devicePixelRatio},
        box:{margin:s.margin,padding:s.padding,border:s.border},
        computed:{color:s.color,backgroundColor:s.backgroundColor,fontSize:s.fontSize,padding:s.padding,margin:s.margin,display:s.display,width:s.width,height:s.height,borderRadius:s.borderRadius,fontWeight:s.fontWeight,fontFamily:s.fontFamily,lineHeight:s.lineHeight,letterSpacing:s.letterSpacing,textAlign:s.textAlign,border:s.border,borderColor:s.borderColor,borderWidth:s.borderWidth,opacity:s.opacity,gap:s.gap,flexDirection:s.flexDirection,transform:s.transform}}},"*");
    };
    addEventListener("message",e=>{if(e.source===parent && e.data?.type==="runium-visual-mode" && e.data.session===c.session && e.data.buildId===c.buildId){
      enabled=e.data.enabled===true; if(!enabled){reset();selected=null;}
    }
      if(e.source!==parent || e.data?.session!==c.session || e.data.buildId!==c.buildId)return;
      if(e.data.type==="runium-visual-reset")reset();
      if(e.data.type==="runium-visual-select" && enabled && typeof e.data.key==="string" && /^[0-9]{1,8}$/.test(e.data.key)){
        const el=document.querySelector("["+c.attr+'="'+e.data.key+'"]');
        if(el){reset();selected=el;el.scrollIntoView({block:"nearest",inline:"nearest"});send(el,"runium-visual-selection",e.data.additive===true);}
      }
      if(e.data.type==="runium-visual-try" && enabled && selected instanceof HTMLElement && selected.getAttribute(c.attr)===e.data.key){
        reset(); const r=e.data.request;
        if(r?.kind==="text" && selected.childNodes.length===1 && selected.firstChild?.nodeType===3 && typeof r.value==="string" && r.value.length<=10000){
          const old=selected.textContent;selected.textContent=r.value;const el=selected;restore=()=>{el.textContent=old;};
        } else if((r?.kind==="css" || r?.kind==="style") && ["color","background-color","font-size","font-weight","margin","padding","gap","width","height","border-radius","display","align-items","justify-content","font-family","line-height","letter-spacing","text-align","border","border-color","border-width","opacity","flex-direction","transform"].includes(r.property) && typeof r.value==="string" && r.value.length<=150 && CSS.supports(r.property,r.value)){
          const el=selected, old=el.getAttribute("style");el.style.setProperty(r.property,r.value);restore=()=>{if(old===null)el.removeAttribute("style");else el.setAttribute("style",old);};
        }
      }
    });
    document.addEventListener("click",e=>{if(!enabled)return; e.preventDefault();e.stopImmediatePropagation(); reset();selected=e.target;send(selected,"runium-visual-selection",e.shiftKey);},true);
    addEventListener("keydown",e=>{
      if(!enabled || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target?.isContentEditable)return;
      const key=e.key.toLowerCase();
      if(["v","h","m"].includes(key)){e.preventDefault();parent.postMessage({type:"runium-visual-tool",session:c.session,buildId:c.buildId,key},"*");}
    },true);
    addEventListener("wheel",e=>{
      if(enabled && (e.ctrlKey || e.metaKey)){e.preventDefault();parent.postMessage({type:"runium-visual-zoom",session:c.session,buildId:c.buildId,delta:Math.max(-100,Math.min(100,e.deltaY))},"*");}
    },{passive:false});
    let hover=null, hoverFrame=0;
    document.addEventListener("pointermove",e=>{if(!enabled || e.target===hover)return; hover=e.target;
      cancelAnimationFrame(hoverFrame);hoverFrame=requestAnimationFrame(()=>send(hover,"runium-visual-hover"));},true);
    const refresh=()=>{if(!enabled||!selected)return; cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>send(selected,"runium-visual-geometry"));};
    addEventListener("scroll",refresh,true);addEventListener("resize",refresh);
  })();</script>`;
}

export function readVisualObservation(event: MessageEvent, frame: Window | null, session: string, buildId: string, map: VisualMap, revision: string): { observation: VisualObservation; ref: VisualRef | null } | null {
  const d = event.data;
  if (!frame || event.source !== frame || !d || !["runium-visual-selection", "runium-visual-hover", "runium-visual-geometry"].includes(d.type) || d.session !== session || d.buildId !== buildId) return null;
  const o = d.observation;
  if (!o || typeof o.tag !== "string" || o.tag.length > 80 || !(o.key === null || typeof o.key === "string" && /^\d{1,8}$/.test(o.key))) return null;
  const numbers = (obj: unknown, keys: string[]) => !!obj && typeof obj === "object" && keys.every(k => Number.isFinite((obj as Record<string, unknown>)[k]) && Math.abs((obj as Record<string, number>)[k]!) <= 1e8);
  if (!numbers(o.rect, ["x","y","width","height"]) || !numbers(o.viewport, ["width","height","scrollX","scrollY","dpr"])) return null;
  if (!o.box || ["margin", "padding", "border"].some(key => typeof o.box[key] !== "string" || o.box[key].length > 200)) return null;
  const computed: Record<string,string> = {};
  for (const key of ["color","backgroundColor","fontSize","padding","margin","display"]) {
    if (typeof o.computed?.[key] !== "string" || o.computed[key].length > 200) return null;
    computed[key] = o.computed[key];
  }
  for (const key of ["width","height","borderRadius","fontWeight","fontFamily","lineHeight","letterSpacing","textAlign","border","borderColor","borderWidth","opacity","gap","flexDirection","transform"]) {
    if (typeof o.computed?.[key] === "string" && o.computed[key].length <= 200) computed[key] = o.computed[key];
  }
  const ref = o.key === null ? null : map.refs.get(o.key) ?? null;
  if (ref && (ref.buildId !== buildId || ref.revision !== revision || ref.tag !== o.tag)) return null;
  return { observation: { key: ref?.key ?? null, tag: o.tag, additive: o.additive === true, text: typeof o.text === "string" ? o.text.slice(0, 10000) : "", rect: { x:o.rect.x,y:o.rect.y,width:o.rect.width,height:o.rect.height }, viewport: { width:o.viewport.width,height:o.viewport.height,scrollX:o.viewport.scrollX,scrollY:o.viewport.scrollY,dpr:o.viewport.dpr }, computed, box: { margin: String(o.box?.margin ?? "").slice(0, 200), padding: String(o.box?.padding ?? "").slice(0, 200), border: String(o.box?.border ?? "").slice(0, 200) } }, ref };
}
