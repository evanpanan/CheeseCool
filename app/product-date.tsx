'use client';
import {useEffect,useRef,useState} from 'react';
import {ProductSelect} from './product-select';
/** Explicit date fields use our picker; the value sent to the API remains YYYY-MM-DD. */
export function ProductDate({value,onChange,required=false}:{value:string;onChange:(value:string)=>void;required?:boolean}){
 const [parts,setParts]=useState(()=>value.split('-')),emitted=useRef(value);
 useEffect(()=>{if(value!==emitted.current){setParts(value.split('-'));emitted.current=value;}},[value]);
 const [year='',month='',day='']=parts,days=new Date(Date.UTC(Number(year)||2000,Number(month)||1,0)).getUTCDate();
 function change(index:number,text:string){const next=[year,month,day];next[index]=text;const maximum=new Date(Date.UTC(Number(next[0])||2000,Number(next[1])||1,0)).getUTCDate();if(Number(next[2])>maximum)next[2]=String(maximum).padStart(2,'0');setParts(next);const valid=/^[1-9]\d{3}$/.test(next[0])&&Number(next[1])>=1&&Number(next[1])<=12&&Number(next[2])>=1&&Number(next[2])<=maximum;emitted.current=valid?next.join('-'):'';onChange(emitted.current);}
 return <div className="cc-date" role="group" aria-label="日期"><label>年<input aria-label="年份" inputMode="numeric" pattern="[1-9][0-9]{3}" maxLength={4} required={required} value={year} onChange={e=>change(0,e.target.value.replace(/\D/g,''))}/></label><label>月<ProductSelect aria-label="月份" value={month} required={required} onChange={e=>change(1,e.target.value)}><option value="">选择月</option>{Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{i+1} 月</option>)}</ProductSelect></label><label>日<ProductSelect aria-label="日期中的日" value={day} required={required} onChange={e=>change(2,e.target.value)}><option value="">选择日</option>{Array.from({length:days},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>{i+1} 日</option>)}</ProductSelect></label></div>;
}
