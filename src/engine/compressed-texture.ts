// NINOMIYA-RUSH (gamonyoro) src/compressed-texture.ts を移植 (2026-12-07)。BC1/S3TC 圧縮テクスチャ生成。
import * as T from 'three'

// The repeating microtextures are almost monochromatic. A luminance endpoint
// fit is sufficient for these 4×4 blocks and keeps the generated payload small.
export function compressBc1(image:HTMLCanvasElement) {
  const mipmaps: {data:Uint8Array,width:number,height:number}[]=[]
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  for(let size=image.width;size>=1;size>>=1){
    canvas.width=canvas.height=size
    ctx.drawImage(image,0,0,size,size)
    const rgba=ctx.getImageData(0,0,size,size).data
    const blocks=Math.ceil(size/4)
    const data=new Uint8Array(blocks*blocks*8)
    const view=new DataView(data.buffer)
    const pixels=new Uint32Array(16)
    let cursor=0
    for(let y=0;y<size;y+=4)for(let x=0;x<size;x+=4){
      let lo=0xffff,hi=0
      for(let v=0;v<4;v++)for(let u=0;u<4;u++){
        const i=(Math.min(y+v,size-1)*size+Math.min(x+u,size-1))*4
        const r=rgba[i],g=rgba[i+1],b=rgba[i+2]
        const packed=(r>>3)<<11|(g>>2)<<5|(b>>3)
        pixels[v*4+u]=r<<16|g<<8|b
        lo=Math.min(lo,packed)
        hi=Math.max(hi,packed)
      }
      if(hi===lo){if(hi===65535)lo--;else hi++}
      const rgb=(p:number)=>[(p>>11)*255/31,((p>>5)&63)*255/63,(p&31)*255/31]
      const a=rgb(hi),b=rgb(lo)
      const palette=[a,b,a.map((v,i)=>(2*v+b[i])/3),a.map((v,i)=>(v+2*b[i])/3)]
      let selectors=0
      for(let i=0;i<16;i++){
        const r=pixels[i]>>16,g=(pixels[i]>>8)&255,b=pixels[i]&255
        let chosen=0,best=Infinity
        palette.forEach(([pr,pg,pb],j)=>{
          const error=(r-pr)**2+(g-pg)**2+(b-pb)**2
          if(error<best){best=error;chosen=j}
        })
        selectors|=chosen<<(i*2)
      }
      view.setUint16(cursor,hi,true)
      view.setUint16(cursor+2,lo,true)
      view.setUint32(cursor+4,selectors,true)
      cursor+=8
    }
    mipmaps.push({data,width:size,height:size})
  }
  const texture=new T.CompressedTexture(mipmaps,image.width,image.height,T.RGB_S3TC_DXT1_Format)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  texture.needsUpdate=true
  return texture
}
