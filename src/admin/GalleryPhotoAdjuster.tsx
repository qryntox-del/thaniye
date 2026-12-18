import {useState} from 'react';
import {RotateCcw,Image as PhotoIcon,Maximize2,ScanLine} from 'lucide-react';
import {MediaImage} from '../components/ui/MediaImage';
import {FULL_PHOTO,galleryImageStyle,normalizeFraming,type GalleryFraming} from './galleryFraming';

const shapes=[['featured','Featured','5 / 4'],['wide','Wide tile','16 / 9'],['square','Square','1 / 1']] as const;

export function GalleryPhotoAdjuster({src,galleryId,revision,frame,onChange}:{
  src?:string;galleryId?:string;revision?:number;frame:GalleryFraming;onChange:(frame:GalleryFraming)=>void;
}){
  const [shape,setShape]=useState<typeof shapes[number][0]>('featured');
  const active=shapes.find(item=>item[0]===shape)!;
  const update=(patch:Partial<GalleryFraming>)=>onChange(normalizeFraming({...frame,...patch}));
  return <section className="tf-framing-panel" aria-labelledby="tf-framing-heading">
    <div className="tf-framing-heading"><div><h3 id="tf-framing-heading">Adjust photo</h3><p>Choose how the photo appears on the website. The original upload remains intact.</p></div>
    <button type="button" className="tf-secondary tf-frame-reset" onClick={()=>onChange({...FULL_PHOTO})}><RotateCcw size={15}/> Reset</button></div>
    <div className="tf-framing-layout">
      <div className="tf-framing-preview-area">
        <div className="tf-framing-views" role="group" aria-label="Preview card shape">
          {shapes.map(([key,label])=><button key={key} type="button" className={shape===key?'tf-selected':'tf-secondary'} aria-pressed={shape===key} onClick={()=>setShape(key)}>{label}</button>)}
        </div>
        <div className="tf-framing-preview" style={{aspectRatio:active[2]}}>
          {src?<img alt="Gallery photo preview" src={src} style={galleryImageStyle(frame)}/>:galleryId?<MediaImage galleryId={galleryId} revision={revision} alt="Gallery photo preview" className="tf-framing-image" framing={frame}/>:<PhotoIcon size={32}/>}
        </div>
        <small>Preview only — actual gallery sizes adapt to desktop and mobile.</small>
      </div>
      <div className="tf-framing-controls">
        <div className="tf-framing-modes" role="group" aria-label="Photo fit">
          <button type="button" className={frame.mode==='fit'?'tf-selected':'tf-secondary'} aria-pressed={frame.mode==='fit'} onClick={()=>onChange({...FULL_PHOTO})}><Maximize2 size={18}/> Fit full photo</button>
          <button type="button" className={frame.mode==='fill'?'tf-selected':'tf-secondary'} aria-pressed={frame.mode==='fill'} onClick={()=>update({mode:'fill'})}><ScanLine size={18}/> Fill card / crop</button>
        </div>
        {frame.mode==='fit'?<p className="tf-framing-tip">Shows the complete image, including its top and bottom. No cropping.</p>:<>
          <label>Zoom <span>{frame.zoom}%</span><input type="range" min={100} max={250} step={1} value={frame.zoom} onChange={e=>update({zoom:Number(e.target.value)})}/></label>
          <label>Horizontal position <span>{frame.x}%</span><input type="range" min={0} max={100} step={1} value={frame.x} onChange={e=>update({x:Number(e.target.value)})}/><small>Left to right</small></label>
          <label>Vertical position <span>{frame.y}%</span><input type="range" min={0} max={100} step={1} value={frame.y} onChange={e=>update({y:Number(e.target.value)})}/><small>Top to bottom</small></label>
        </>}
      </div>
    </div>
  </section>;
}
