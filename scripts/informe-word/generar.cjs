const fs=require('fs'),path=require('path');
const REPO=process.argv[3];
const W=process.argv[2];
const md=fs.readFileSync(REPO+'/docs/11-informe-final/informe-final.md','utf8').replace(/\r\n/g,'\n').split('\n');
let doc=fs.readFileSync(W+'/word/document.xml','utf8');
const bi=doc.indexOf('<w:body>');
const head=doc.slice(0,bi);
const bodyOld=doc.slice(bi);
const h1=bodyOld.indexOf('Ttulo1');
let front=bodyOld.slice(0,bodyOld.lastIndexOf('<w:p ',h1));
const sect=doc.slice(doc.lastIndexOf('<w:sectPr'));
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];const hoy=new Date();front=front.replace(/\d{1,2} de [a-z]+ de \d{4}/,hoy.getDate()+' de '+MESES[hoy.getMonth()]+' de '+hoy.getFullYear());
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function run(t,f,sz){
  if(!t)return'';
  let rp='';
  if(f.code)rp+='<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>';
  if(f.b)rp+='<w:b/><w:bCs/>';
  if(f.i)rp+='<w:i/><w:iCs/>';
  const s=f.code?(sz?sz-1:19):sz; if(s)rp+=`<w:sz w:val="${s}"/><w:szCs w:val="${s}"/>`;
  return `<w:r>${rp?`<w:rPr>${rp}</w:rPr>`:''}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
}
function inline(t,f={},sz){
  let out='';const re=/(\*\*(.+?)\*\*|`([^`]+)`|\*([^*\s][^*]*?)\*)/g;let last=0,m;
  while((m=re.exec(t))){
    out+=run(t.slice(last,m.index),f,sz);
    if(m[2]!==undefined)out+=inline(m[2],{...f,b:true},sz);
    else if(m[3]!==undefined)out+=run(m[3],{...f,code:true},sz);
    else out+=run(m[4],{...f,i:true},sz);
    last=m.index+m[0].length;
  }
  return out+run(t.slice(last),f,sz);
}
let bm=100, tabla=0, fig=0, tituloActual='', numId=10; const numExtra=[];
const media=['fig2-estados','fig1-arquitectura','fig3-datos','fig4-trazabilidad'];
const imgs=[];
function para(t){return `<w:p><w:pPr><w:spacing w:after="80" w:line="250" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>${inline(t)}</w:p>`;}
function heading(nivel,t){bm++;const txt=nivel===1?t.toLocaleUpperCase('es'):t;
  return `<w:p><w:pPr><w:pStyle w:val="${nivel===1?'Ttulo1':'Ttulo2'}"/><w:spacing w:before="${nivel===1?200:140}" w:after="${nivel===1?100:70}"/></w:pPr><w:bookmarkStart w:id="${bm}" w:name="_Toc9${bm}"/><w:r><w:t>${esc(txt)}</w:t></w:r><w:bookmarkEnd w:id="${bm}"/></w:p>`;}
function li(t,id){return `<w:p><w:pPr><w:pStyle w:val="Prrafodelista"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${id}"/></w:numPr><w:spacing w:after="40" w:line="250" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>${inline(t)}</w:p>`;}
function cells(l){return l.replace(/^\|/,'').replace(/\|$/,'').split('|').map(s=>s.trim());}
function tabla_(rows){
  tabla++;const n=rows[0].length;
  const plain=s=>s.replace(/[*`]/g,'');
  const wt=[];for(let c=0;c<n;c++){const L=rows.map(r=>plain(r[c]||'').length);const avg=L.reduce((a,b)=>a+b,0)/L.length;wt.push(Math.max(9,Math.min(70,Math.sqrt(avg)*Math.sqrt(Math.max(...L)))));}
  const tot=wt.reduce((a,b)=>a+b,0);let wd=wt.map(x=>Math.max(700,Math.round(9638*x/tot)));
  const diff=9638-wd.reduce((a,b)=>a+b,0);wd[wd.indexOf(Math.max(...wd))]+=diff;
  const cap=`<w:p><w:pPr><w:keepNext/><w:spacing w:before="120"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="17"/><w:szCs w:val="17"/></w:rPr><w:t>TABLA ${tabla}</w:t></w:r></w:p><w:p><w:pPr><w:keepNext/><w:spacing w:after="60"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:smallCaps/><w:sz w:val="17"/><w:szCs w:val="17"/></w:rPr><w:t>${esc(tituloActual)}</w:t></w:r></w:p>`;
  let x=cap+`<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/><w:left w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/><w:right w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/></w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="10" w:type="dxa"/><w:right w:w="10" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="0000" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="0"/></w:tblPr><w:tblGrid>${wd.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;
  rows.forEach((r,ri)=>{
    const hd=ri===0;
    x+=`<w:tr><w:trPr><w:cantSplit/>${hd?'<w:tblHeader/>':''}</w:trPr>`;
    for(let c=0;c<n;c++){
      const bb=hd?'<w:bottom w:val="single" w:sz="12" w:space="0" w:color="000000"/>':'<w:bottom w:val="single" w:sz="4" w:space="0" w:color="7F7F7F"/>';
      x+=`<w:tc><w:tcPr><w:tcW w:w="${wd[c]}" w:type="dxa"/><w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="7F7F7F"/><w:left w:val="single" w:sz="4" w:space="0" w:color="7F7F7F"/>${bb}<w:right w:val="single" w:sz="4" w:space="0" w:color="7F7F7F"/></w:tcBorders><w:tcMar><w:top w:w="30" w:type="dxa"/><w:left w:w="60" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:after="10" w:line="230" w:lineRule="auto"/>${hd?'<w:jc w:val="center"/>':''}</w:pPr>${inline(r[c]||'',hd?{b:true}:{},17)}</w:p></w:tc>`;
    }
    x+='</w:tr>';
  });
  return x+`</w:tbl><w:p><w:pPr><w:spacing w:after="60"/></w:pPr></w:p>`;
}
function png(file){const b=fs.readFileSync(file);return {w:b.readUInt32BE(16),h:b.readUInt32BE(20)};}
function imagen(rel){
  fig++;const file=REPO+'/docs/11-informe-final/'+rel;const {w,h}=png(file);
  const cx=5905500,cy=Math.round(cx*h/w);imgs.push(file);const rid='rId'+(6+fig);
  return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="80" w:after="100"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${100+fig}" name="Figura ${fig}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${100+fig}" name="fig${fig}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
let out='';let i=md.findIndex(l=>l.startsWith('## 1.'));let curList=null;
for(;i<md.length;i++){
  const l=md[i];
  if(!l.trim()){curList=null;continue;}
  let m;
  if((m=l.match(/^## (.+)/))){tituloActual=m[1].replace(/^\d+(\.\d+)*\.?\s+/,'');out+=heading(1,m[1]);continue;}
  if((m=l.match(/^### (.+)/))){tituloActual=m[1].replace(/^\d+(\.\d+)*\.?\s+/,'');out+=heading(2,m[1]);continue;}
  if((m=l.match(/^!\[[^\]]*\]\(([^)]+)\)/))){out+=imagen(m[1]);continue;}
  if(l.startsWith('|')){const rows=[];while(i<md.length&&md[i].startsWith('|')){if(!/^\|[\s:|-]+\|$/.test(md[i]))rows.push(cells(md[i]));i++;}i--;out+=tabla_(rows);continue;}
  if((m=l.match(/^- (.+)/))){out+=li(m[1],2);continue;}
  if((m=l.match(/^\d+\. (.+)/))){if(!curList){curList=++numId;numExtra.push(curList);}out+=li(m[1],curList);continue;}
  out+=para(l);
}
fs.writeFileSync(W+'/word/document.xml',head+front+out+sect);
let num=fs.readFileSync(W+'/word/numbering.xml','utf8');
num=num.replace(/<w:num w:numId="(?:[4-9]|\d{2,})"[\s\S]*?<\/w:num>/g,''); // idempotente: quita las listas de una regeneración anterior
num=num.replace('</w:numbering>',numExtra.map(n=>`<w:num w:numId="${n}"><w:abstractNumId w:val="2"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join('')+'</w:numbering>');
fs.writeFileSync(W+'/word/numbering.xml',num);
imgs.forEach((f,k)=>fs.copyFileSync(f,W+`/word/media/image${k+1}.png`));
console.log({tablas:tabla,figuras:fig,listas:numExtra.length,largo:out.length});
