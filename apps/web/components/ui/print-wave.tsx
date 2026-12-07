import { useId } from 'react';
const contour=(index:number):string=>{
  const points=Array.from({length:121},(_,step)=>{
    const theta=step/120*Math.PI*2;const radius=24+index*6.5;
    const wave=1+.16*Math.sin(theta*3+.65)+.08*Math.cos(theta*5-index*.045);
    const x=240+Math.cos(theta)*radius*wave*1.18+Math.sin(theta*2)*10;
    const y=212+Math.sin(theta)*radius*wave*.82;
    return (step?'L':'M')+x.toFixed(1)+','+y.toFixed(1);
  });return points.join(' ')+'Z';
};
export function PrintWave({className=''}:{className?:string}){
  const id=useId();
  return <svg className={'print-wave '+className} viewBox="0 0 480 424" fill="none" aria-hidden="true"><defs><clipPath id={id}><rect width="480" height="424"/></clipPath></defs><g clipPath={'url(#'+id+')'}><g transform="translate(4,-2)" stroke="var(--print-coral)" opacity=".58">{Array.from({length:25},(_,i)=><path key={i} d={contour(i)} strokeWidth={i%4===0?2:1}/>)}</g><g stroke="var(--accent)">{Array.from({length:25},(_,i)=><path key={i} d={contour(i)} strokeWidth={i%5===0?2.2:1.1}/>)}</g><circle cx="240" cy="212" r="4" fill="var(--paper)"/></g></svg>;
}
