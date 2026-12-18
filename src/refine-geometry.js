import * as THREE from 'three';

// Split shared edges on both incident triangles. Independent triangle
// tessellation leaves T-junctions that open into visible cracks when bent.
export function refineGeometry(source,maxEdge,passes=8){
  const vertices=[],lookup=new Map(),remap=[];
  const p=source.attributes.position;
  for(let i=0;i<p.count;i++){
    const v=[p.getX(i),p.getY(i),p.getZ(i)],key=v.join(',');
    if(!lookup.has(key)){lookup.set(key,vertices.length);vertices.push(v);}
    remap[i]=lookup.get(key);
  }
  let faces=Array.from(source.index?.array??Array.from({length:p.count},(_,i)=>i),i=>remap[i]);
  const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
  for(let pass=0;pass<passes;pass++){
    const split=new Map();
    for(let i=0;i<faces.length;i+=3)for(const [a,b] of [[faces[i],faces[i+1]],[faces[i+1],faces[i+2]],[faces[i+2],faces[i]]]){
      const va=vertices[a],vb=vertices[b],k=key(a,b);
      if(Math.hypot(va[0]-vb[0],va[1]-vb[1],va[2]-vb[2])>maxEdge&&!split.has(k)){
        split.set(k,vertices.length);vertices.push(va.map((n,j)=>(n+vb[j])/2));
      }
    }
    if(!split.size)break;
    const result=[];
    for(let i=0;i<faces.length;i+=3){
      const [a,b,c]=faces.slice(i,i+3),ab=split.get(key(a,b)),bc=split.get(key(b,c)),ca=split.get(key(c,a));
      const flags=(ab!==undefined?1:0)|(bc!==undefined?2:0)|(ca!==undefined?4:0);
      if(flags===0)result.push(a,b,c);
      if(flags===1)result.push(a,ab,c,ab,b,c);
      if(flags===2)result.push(a,b,bc,a,bc,c);
      if(flags===4)result.push(a,b,ca,b,c,ca);
      if(flags===3)result.push(b,bc,ab,a,ab,c,ab,bc,c);
      if(flags===5)result.push(a,ab,ca,ab,b,c,ab,c,ca);
      if(flags===6)result.push(c,ca,bc,a,b,ca,b,bc,ca);
      if(flags===7)result.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
    }
    faces=result;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));
  geometry.setIndex(faces);geometry.computeVertexNormals();return geometry;
}
