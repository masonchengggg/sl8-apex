// FIT protocol: definitions carry field sizes, endianness and optional developer fields.
function session(buffer){
 const v=new DataView(buffer),u=i=>v.getUint8(i)
 if(v.getUint32(8)!==0x2e464954)throw Error()
 let i=u(0),end=i+v.getUint32(4,true),defs=[]
 if(end>buffer.byteLength)throw Error()
 while(i<end){
  const h=u(i++),id=h&128?(h>>5)&3:h&15
  if(!(h&128)&&(h&64)){
   i++
   const le=u(i++)===0,n=v.getUint16(i,le);i+=2
   const fields=[]
   for(let j=u(i++);j--;i+=3)fields.push([u(i),u(i+1)])
   if(h&32)for(let j=u(i++);j--;i+=3)fields.push([-1,u(i+1)])
   defs[id]={le,n,fields}
  }else{
   const {le,n,fields}=defs[id],x={}
   for(const [k,size] of fields){
    if(h&128&&k===253)continue
    if(n===18&&[1,2,4].includes(size)){
     const a=size===4?v.getUint32(i,le):size===2?v.getUint16(i,le):u(i)
     if(a!==2**(8*size)-1)x[k]=a
    }
    i+=size
   }
   if(n===18&&x[2]&&x[8]&&(!x[5]||x[5]===2))return [new Date((x[2]+631065600+28800)*1000).toISOString().slice(0,19),x[8]/1000,x[20],x[34],x[16],x[9]/100,'FIT']
  }
 }
 throw Error()
}
export async function parse(f){
 if(/\.fit$/i.test(f.name))return ['fit',session(await f.arrayBuffer())]
 const {data_date:d,new_data:a}=JSON.parse(await f.text())
 const h=[d,Number(a.sleep?.duration_hours)*60,Number(a.heart?.resting_hr),Number(a.heart?.hrv_ms)]
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||!h.slice(1).some(x=>x>0&&Number.isFinite(x)))throw Error()
 return ['health',h]
}
