import {House} from 'lucide-react'
import {center,distance,fmt,type Point,type Method} from './clustering'

const houses:Point[]=[[1,0],[2,0],[100,0]]
const sites=(['medians','means'] as Method[]).map(method=>{
  const shop=center(houses,method)
  const lengths=houses.map(h=>distance(h,shop,method))
  return {km:shop[0],lengths}
})
export const storeOptions=sites.map(site=>fmt(site.km)+' km')

// Use the unrounded mean throughout, including when comparing squared distances.
export function StoreDistance({reveal,squared}:{reveal:boolean;squared:boolean}){
  const totals=sites.map(site=>site.lengths.reduce((sum,d)=>sum+(squared?d*d:d),0))
  const max=Math.max(...totals)
  return <section className="store-example" aria-label="一本道の3軒と出店候補">
    <div className="store-houses">{houses.map(([km])=>
      <b key={km}><House size={21}/>{km} km</b>)}</div>
    {sites.map(({lengths},i)=><div key={i} className="store-plan">
      <div><b>{storeOptions[i]} に出店</b>
        <strong>{reveal?fmt(totals[i]):'？'} {squared?'km²':'km'}</strong>
      </div>
      <div className="store-bar">{reveal&&<span style={{width:totals[i]/max*100+'%'}} data-best={totals[i]===Math.min(...totals)}/>}</div>
      <small>{reveal?lengths.map(d=>fmt(d)+(squared?'²':'')).join(' ＋ '):'家から店までの距離を足すと？'}</small>
    </div>)}
  </section>
}
