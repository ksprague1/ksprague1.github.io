// Replay viewer core: palette, pixel fonts, sprite-sheet cells, rank and suit stamping,
// layout math and pixel-exact canvas helpers.
// Top-level declarations are global to the page scripts that load this file.
// ================= palette =================
const u32=h=>{const n=parseInt(h.slice(1),16);return((255<<24)|((n&255)<<16)|(((n>>8)&255)<<8)|(n>>16))>>>0};
const HEX={o:'#1b1420',k:'#1b1420',w:'#ffffff',c:'#f5efe2',s:'#f2c48f',r:'#d8393f',p:'#7b4ab8',y:'#f2c14e',Y:'#c98a1a',b:'#2f6fd0',B:'#1d3a7a',l:'#9cc8f2',g:'#3a9a5a',n:'#f08fb0',e:'#e27b1c',d:'#3d3450',G:'#8a93a0',h:'#7a5230',q:'#e4e0ea',P:'#fde3ea',m:'#bfe6c9',a:'#9aa6b3'};
const P={};for(const k in HEX)P[k]=u32(HEX[k]);
const O=P.o;

// ================= sprites & raster =================
const FW=71,FH=95;
const MAIN=4;
const mk=(w,h)=>({w,h,kx:FW/w,ky:FH/h,p:new Uint32Array(w*h)});
const ok=s=>s.kx; // one native pixel, in full-grid units
// vector primitives in 71x95 coordinates, point-sampled at pixel centres (strict nearest, no blending)
function fill(s,t,c,x0=0,y0=0,x1=FW,y1=FH){
  const a=Math.max(0,Math.floor(x0/s.kx)),b=Math.max(0,Math.floor(y0/s.ky)),e=Math.min(s.w,Math.ceil(x1/s.kx)),f=Math.min(s.h,Math.ceil(y1/s.ky));
  for(let y=b;y<f;y++)for(let x=a;x<e;x++)if(t((x+.5)*s.kx,(y+.5)*s.ky))s.p[y*s.w+x]=c;
}
const inRR=(x0,y0,w,h,r)=>(x,y)=>{const dx=Math.max(x0+r-x,0,x-(x0+w-r)),dy=Math.max(y0+r-y,0,y-(y0+h-r));return x>=x0&&x<=x0+w&&y>=y0&&y<=y0+h&&dx*dx+dy*dy<=r*r};
const rr=(s,x,y,w,h,r,c)=>fill(s,inRR(x,y,w,h,r),c,x,y,x+w,y+h);
function seg(s,x0,y0,x1,y1,t,c){t=Math.max(t,ok(s));const dx=x1-x0,dy=y1-y0,L=dx*dx+dy*dy||1;fill(s,(x,y)=>{let u=((x-x0)*dx+(y-y0)*dy)/L;u=Math.max(0,Math.min(1,u));return(x-x0-u*dx)**2+(y-y0-u*dy)**2<=t*t/4},c,Math.min(x0,x1)-t,Math.min(y0,y1)-t,Math.max(x0,x1)+t,Math.max(y0,y1)+t)}
function frame(s,bg){const t=Math.max(1,ok(s));rr(s,0,0,FW,FH,6,O);rr(s,t,t,FW-2*t,FH-2*t,Math.max(1,6-t),bg)}
// native-pixel helpers
function nmap(s,rows,x0,y0,pal=P){rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch!=='.'&&pal[ch]!==undefined){const X=x0+x,Y=y0+y;if(X>=0&&Y>=0&&X<s.w&&Y<s.h)s.p[Y*s.w+X]=pal[ch]}}))}

// ================= bitmap fonts =================
const F35={A:'.#.#.####.##.#',B:'##.#.###.#.###.',C:'.###..#..#...##',D:'##.#.##.##.###.',E:'####..##.#..###',F:'####..##.#..#..',G:'.###..#.##.#.##',H:'#.##.####.##.#',I:'###.#..#..#.###',J:'..#..#..##.#.#.',K:'#.##.###.#.##.#',L:'#..#..#..#..###',M:'#.#####.##.##.#',N:'##.#.##.##.##.#',O:'.#.#.##.##.#.#.',P:'##.#.###.#..#..',Q:'.#.#.##.###..##',R:'##.#.###.#.##.#',S:'.###...#...###.',T:'###.#..#..#..#.',U:'#.##.##.##.####',V:'#.##.##.##.#.#.',W:'#.##.#######.#',X:'#.##.#.#.#.##.#',Y:'#.##.#.#..#..#.',Z:'###..#.#.#..###',
'0':'####.##.##.####','1':'.#.##..#..#.###','2':'##...#.#.#..###','3':'##...#.#...###.','4':'#.##.####..#..#','5':'####..##...###.','6':'.###..####.####','7':'###..#.#..#..#.','8':'####.#####.####','9':'####.####..###.',
'+':'....#.###.#....','-':'......###......','.':'.............#.',',':'..........#.#..',':':'....#.....#....','/':'..#..#.#.#..#..','(':'.#.#..#..#...#.',')':'.#...#..#..#.#.',"'":'.#..#..........','!':'.#..#..#.....#.','?':'##...#.#.....#.','%':'#.#..#.#.#..#.#','=':'...###...###...','[':'##.#..#..#..##.',']':'.##..#..#..#.##','"':'#.##.#.........','_':'............###',' ':'...............','#':'#.####.####.#.#','$':'.####..#..####.','>':'#...#...#.#.#..','<':'..#.#.#...#...#'};
// fix rows that lost a char above (A,H,W) to exactly 15
for(const k in F35){let v=F35[k];if(v.length===14)v=v.slice(0,3)+v.slice(3);F35[k]=v.padEnd(15,'.')}
Object.assign(F35,{'♠':'.#.######.#.###','♥':'#.#######.#....','♦':'.#.###.#.......','♣':'######.#.###...','·':'.......#.......'});
F35.A='.#.#.####.##.#'+'#'.slice(0,0);F35.A='.#.'+'#.#'+'###'+'#.#'+'#.#';F35.H='#.#'+'#.#'+'###'+'#.#'+'#.#';F35.W='#.#'+'#.#'+'#.#'+'###'+'#.#';F35.M='#.#'+'###'+'###'+'#.#'+'#.#';
const F57={A:['.###.','#...#','#...#','#####','#...#','#...#','#...#'],2:['.###.','#...#','....#','..##.','.#...','#....','#####'],3:['####.','....#','....#','.###.','....#','....#','####.'],4:['#..#.','#..#.','#..#.','#####','...#.','...#.','...#.'],5:['#####','#....','####.','....#','....#','#...#','.###.'],6:['.###.','#....','#....','####.','#...#','#...#','.###.'],7:['#####','....#','...#.','..#..','.#...','.#...','.#...'],8:['.###.','#...#','#...#','.###.','#...#','#...#','.###.'],9:['.###.','#...#','#...#','.####','....#','....#','.###.'],0:['.###.','#...#','#..##','#.#.#','##..#','#...#','.###.'],1:['.#.','##.','.#.','.#.','.#.','.#.','###'],J:['..###','...#.','...#.','...#.','#..#.','#..#.','.##..'],Q:['.###.','#...#','#...#','#...#','#.#.#','#..#.','.##.#'],K:['#...#','#..#.','#.#..','##...','#.#..','#..#.','#...#'],X:['#...#','#...#','.#.#.','..#..','.#.#.','#...#','#...#']};

Object.assign(F57,{Y:['#...#','#...#','.#.#.','..#..','..#..','..#..','..#..'],O:['.###.','#...#','#...#','#...#','#...#','#...#','.###.'],U:['#...#','#...#','#...#','#...#','#...#','#...#','.###.'],
 W:['#...#','#...#','#...#','#.#.#','#.#.#','##.##','#...#'],I:['###','.#.','.#.','.#.','.#.','.#.','###'],N:['#...#','##..#','#.#.#','#.#.#','#..##','#...#','#...#'],
 G:['.###.','#...#','#....','#.###','#...#','#...#','.###.'],M:['#...#','##.##','#.#.#','#.#.#','#...#','#...#','#...#'],E:['#####','#....','#....','####.','#....','#....','#####'],
 V:['#...#','#...#','#...#','#...#','.#.#.','.#.#.','..#..'],R:['####.','#...#','#...#','####.','#.#..','#..#.','#...#'],' ':['..','..','..','..','..','..','..']});
const g35=ch=>{const v=F35[ch]||F35[' '];return[0,1,2,3,4].map(r=>v.slice(r*3,r*3+3))};
// ---- clock-style segment glyphs: one table. a=top b=top-right c=bottom-right d=bottom e=bottom-left f=top-left g=middle
function segGlyph(segs,w,h){const m=(h-1)/2,g=[...Array(h)].map(()=>[...'.'.repeat(w)]);const on=(x,y)=>g[y][x]='#';
  for(const sgm of segs){if(sgm==='a')for(let x=0;x<w;x++)on(x,0);if(sgm==='g')for(let x=0;x<w;x++)on(x,m);if(sgm==='d')for(let x=0;x<w;x++)on(x,h-1);
    if(sgm==='f')for(let y=0;y<=m;y++)on(0,y);if(sgm==='b')for(let y=0;y<=m;y++)on(w-1,y);if(sgm==='e')for(let y=m;y<h;y++)on(0,y);if(sgm==='c')for(let y=m;y<h;y++)on(w-1,y)}
  return g.map(r=>r.join(''))}
const DIG={0:'abcdef',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abfgcd'};
const SEG={s:{},b:{}};
for(const[k,v]of Object.entries(DIG)){SEG.s[k]=segGlyph(v,3,5);SEG.b[k]=segGlyph(v,5,7)}
Object.assign(SEG.s,{1:['#','#','#','#','#'],A:segGlyph('abcefg',3,5),J:segGlyph('bcde',3,5),Q:['###.','#.#.','#.#.','#.#.','####'],K:['#..#','#.#.','##..','#.#.','#..#'],
  '+':['...','.#.','###','.#.','...'],'-':['...','...','###','...','...'],X:['...','#.#','.#.','#.#','...'],'.':['.','.','.','.','#'],',':['.','.','.','.','#']});
Object.assign(SEG.b,{1:['#','#','#','#','#','#','#'],X:['.....','#...#','.#.#.','..#..','.#.#.','#...#','.....'],'+':['.....','..#..','..#..','#####','..#..','..#..','.....'],'-':['.....','.....','.....','#####','.....','.....','.....'],'.':['.','.','.','.','.','.','#'],',':['.','.','.','.','.','.','#']});
const SEG57='SEG57',RANK='RANK';
// ================= font module =================
// FONT.mode 'old' keeps the first fonts; 'new' (default) is an original proportional pixel font:
//  - variable advances (I . : · are 1 px, most glyphs 3, M W 5), 1-px letter gap, 1-px word space, kerning pairs, a compact "10" (plain 1-px 1 before 0: 5 px in all);
//  - confusables split: square segment 0 vs round O vs D vs Q; hooked 2-px 1 vs 1-px I; 5 vs S; 2 vs Z; 8 vs B; 6 vs G; U vs V; M N W; K vs X;
//  - one baseline / cap height (5 rows for 3x5, 7 for 5x7), round glyphs with cut corners, 1-px strokes;
//  - every glyph is 1-bit: a cell is the text colour ('#') or empty ('.'); no shaded / anti-aliased pixels anywhere.
const FONT={mode:'real'};
// Tiny5 by Stefan Schmidt, SIL OFL 1.1 (see FONTS-LICENSE.txt). Bitmaps generated by tools/fonts/tiny5_to_js.py from the
// official TTF (1 px = 128 units, native size 8 px); entry = [advance px, left bearing px, rows top->bottom incl. 1 descender row].
// BEGIN generated tiny5
const T5={" ":[2,0,".",".",".",".",".","."],"!":[2,0,"#","#","#",".","#","."],"\"":[4,0,"#.#","#.#","...","...","...","..."],"#":[6,0,".#.#.","#####",".#.#.","#####",".#.#.","....."],"$":[4,0,".#.",".##","##.","..#","##.",".#."],"%":[5,0,"....","#..#","..#.",".#..","#..#","...."],"&":[5,0,".#..","#.#.",".#..","#.#.",".#.#","...."],"'":[2,0,"#","#",".",".",".","."],"(":[3,0,".#","#.","#.","#.",".#",".."],")":[3,0,"#.",".#",".#",".#","#.",".."],"*":[4,0,".#.","###",".#.","#.#","...","..."],"+":[4,0,"...",".#.","###",".#.","...","..."],",":[2,0,".",".",".",".","#","#"],"-":[4,0,"...","...","###","...","...","..."],".":[2,0,".",".",".",".","#","."],"/":[3,0,".#",".#","#.","#.","#.",".."],"0":[4,0,".#.","#.#","#.#","#.#",".#.","..."],"1":[4,0,".#","##",".#",".#",".#",".."],"2":[4,0,"##.","..#",".#.","#..","###","..."],"3":[4,0,"##.","..#",".#.","..#","##.","..."],"4":[4,0,"..#",".##","#.#","###","..#","..."],"5":[4,0,"###","#..","##.","..#","##.","..."],"6":[4,0,".##","#..","##.","#.#",".#.","..."],"7":[4,0,"###","..#",".#.",".#.",".#.","..."],"8":[4,0,".#.","#.#",".#.","#.#",".#.","..."],"9":[4,0,".#.","#.#",".##","..#","##.","..."],":":[2,0,".","#",".",".","#","."],";":[2,0,".","#",".",".","#","#"],"<":[4,0,"..#",".#.","#..",".#.","..#","..."],"=":[4,0,"...","###","...","###","...","..."],">":[4,0,"#..",".#.","..#",".#.","#..","..."],"?":[4,0,"##.","..#",".#.","...",".#.","..."],"@":[5,0,".##.","#..#","#.##","#...",".##.","...."],"A":[5,0,".##.","#..#","####","#..#","#..#","...."],"B":[5,0,"###.","#..#","###.","#..#","###.","...."],"C":[5,0,".##.","#..#","#...","#..#",".##.","...."],"D":[5,0,"###.","#..#","#..#","#..#","###.","...."],"E":[5,0,"####","#...","###.","#...","####","...."],"F":[5,0,"####","#...","###.","#...","#...","...."],"G":[5,0,".###","#...","#.##","#..#",".###","...."],"H":[5,0,"#..#","#..#","####","#..#","#..#","...."],"I":[2,0,"#","#","#","#","#","."],"J":[4,0,"..#","..#","..#","#.#",".#.","..."],"K":[5,0,"#..#","#.#.","##..","#.#.","#..#","...."],"L":[5,0,"#...","#...","#...","#...","####","...."],"M":[6,0,"#...#","##.##","#.#.#","#...#","#...#","....."],"N":[5,0,"#..#","##.#","#.##","#..#","#..#","...."],"O":[5,0,".##.","#..#","#..#","#..#",".##.","...."],"P":[5,0,"###.","#..#","###.","#...","#...","...."],"Q":[5,0,".##.","#..#","#..#","#..#",".##.","...#"],"R":[5,0,"###.","#..#","###.","#..#","#..#","...."],"S":[5,0,".###","#...",".##.","...#","###.","...."],"T":[4,0,"###",".#.",".#.",".#.",".#.","..."],"U":[5,0,"#..#","#..#","#..#","#..#",".##.","...."],"V":[6,0,"#...#",".#.#.",".#.#.","..#..","..#..","....."],"W":[6,0,"#.#.#","#.#.#","#.#.#",".#.#.",".#.#.","....."],"X":[6,0,"#...#",".#.#.","..#..",".#.#.","#...#","....."],"Y":[6,0,"#...#",".#.#.","..#..","..#..","..#..","....."],"Z":[5,0,"####","..#.",".#..","#...","####","...."],"[":[3,0,"##","#.","#.","#.","##",".."],"\\":[3,0,"#.","#.",".#",".#",".#",".."],"]":[3,0,"##",".#",".#",".#","##",".."],"^":[4,0,".#.","#.#","...","...","...","..."],"_":[4,0,"...","...","...","...","###","..."],"`":[3,0,".#","..","..","..","..",".."],"a":[4,0,"...",".##","#.#","#.#",".##","..."],"b":[4,0,"#..","##.","#.#","#.#","##.","..."],"c":[4,0,"...",".##","#..","#..",".##","..."],"d":[4,0,"..#",".##","#.#","#.#",".##","..."],"e":[4,0,"...",".#.","###","#..",".##","..."],"f":[3,0,".#","#.","##","#.","#.",".."],"g":[4,0,"...",".##","#.#","#.#",".##","##."],"h":[4,0,"#..","##.","#.#","#.#","#.#","..."],"i":[2,0,".","#","#","#","#","."],"j":[3,0,"..",".#",".#",".#",".#","#."],"k":[4,0,"#..","#.#","##.","#.#","#.#","..."],"l":[2,0,"#","#","#","#","#","."],"m":[6,0,".....","####.","#.#.#","#.#.#","#.#.#","....."],"n":[4,0,"...","##.","#.#","#.#","#.#","..."],"o":[4,0,"...",".#.","#.#","#.#",".#.","..."],"p":[4,0,"...","##.","#.#","#.#","##.","#.."],"q":[4,0,"...",".##","#.#","#.#",".##","..#"],"r":[3,0,"..","##","#.","#.","#.",".."],"s":[4,0,"...",".##","##.","..#","##.","..."],"t":[3,0,"#.","##","#.","#.",".#",".."],"u":[4,0,"...","#.#","#.#","#.#",".##","..."],"v":[4,0,"...","#.#","#.#",".#.",".#.","..."],"w":[6,0,".....","#.#.#","#.#.#",".#.#.",".#.#.","....."],"x":[4,0,"...","#.#",".#.","#.#","#.#","..."],"y":[4,0,"...","#.#","#.#","#.#",".#.","#.."],"z":[4,0,"...","###",".#.","#..","###","..."],"{":[4,0,".##",".#.","#..",".#.",".##","..."],"|":[2,0,"#","#","#","#","#","."],"}":[4,0,"##.",".#.","..#",".#.","##.","..."],"~":[5,0,"....","....",".#.#","#.#.","....","...."],"·":[2,0,".",".","#",".",".","."],"×":[4,0,"...","#.#",".#.","#.#","...","..."],"♠":[6,0,"..#..",".###.","#####","##.##","..#..","....."],"♥":[6,0,".#.#.","#####","#####",".###.","..#..","....."],"♦":[6,0,"..#..",".###.","#####",".###.","..#..","....."],"♣":[6,0,".###.",".###.","#####","##.##","..#..","....."]};
// END generated tiny5
// Tom Thumb by Brian Swetland and Robey Pointer, CC0 (or CC-BY 3.0); see FONTS-LICENSE.txt. Generated by tools/fonts/bdf_to_js.py
// from the official tom-thumb.bdf (3x5 caps, 4-px advance); '·' dropped (it is a block in the BDF).
// BEGIN generated tom-thumb
const TT={" ":[4,0,".",".",".",".",".","."],"!":[4,1,"#","#","#",".","#","."],"\"":[4,0,"#.#","#.#","...","...","...","..."],"#":[4,0,"#.#","###","#.#","###","#.#","..."],"$":[4,0,".##","##.",".##","##.",".#.","..."],"%":[4,0,"#..","..#",".#.","#..","..#","..."],"&":[4,0,"##.","##.","###","#.#",".##","..."],"'":[4,1,"#","#",".",".",".","."],"(":[4,1,".#","#.","#.","#.",".#",".."],")":[4,0,"#.",".#",".#",".#","#.",".."],"*":[4,0,"#.#",".#.","#.#","...","...","..."],"+":[4,0,"...",".#.","###",".#.","...","..."],",":[4,0,"..","..","..",".#","#.",".."],"-":[4,0,"...","...","###","...","...","..."],".":[4,1,".",".",".",".","#","."],"/":[4,0,"..#","..#",".#.","#..","#..","..."],"0":[4,0,".##","#.#","#.#","#.#","##.","..."],"1":[4,0,".#","##",".#",".#",".#",".."],"2":[4,0,"##.","..#",".#.","#..","###","..."],"3":[4,0,"##.","..#",".#.","..#","##.","..."],"4":[4,0,"#.#","#.#","###","..#","..#","..."],"5":[4,0,"###","#..","##.","..#","##.","..."],"6":[4,0,".##","#..","###","#.#","###","..."],"7":[4,0,"###","..#",".#.","#..","#..","..."],"8":[4,0,"###","#.#","###","#.#","###","..."],"9":[4,0,"###","#.#","###","..#","##.","..."],":":[4,1,".","#",".","#",".","."],";":[4,0,"..",".#","..",".#","#.",".."],"<":[4,0,"..#",".#.","#..",".#.","..#","..."],"=":[4,0,"...","###","...","###","...","..."],">":[4,0,"#..",".#.","..#",".#.","#..","..."],"?":[4,0,"###","..#",".#.","...",".#.","..."],"@":[4,0,".#.","#.#","###","#..",".##","..."],"A":[4,0,".#.","#.#","###","#.#","#.#","..."],"B":[4,0,"##.","#.#","##.","#.#","##.","..."],"C":[4,0,".##","#..","#..","#..",".##","..."],"D":[4,0,"##.","#.#","#.#","#.#","##.","..."],"E":[4,0,"###","#..","###","#..","###","..."],"F":[4,0,"###","#..","###","#..","#..","..."],"G":[4,0,".##","#..","###","#.#",".##","..."],"H":[4,0,"#.#","#.#","###","#.#","#.#","..."],"I":[4,0,"###",".#.",".#.",".#.","###","..."],"J":[4,0,"..#","..#","..#","#.#",".#.","..."],"K":[4,0,"#.#","#.#","##.","#.#","#.#","..."],"L":[4,0,"#..","#..","#..","#..","###","..."],"M":[4,0,"#.#","###","###","#.#","#.#","..."],"N":[4,0,"#.#","###","###","###","#.#","..."],"O":[4,0,".#.","#.#","#.#","#.#",".#.","..."],"P":[4,0,"##.","#.#","##.","#..","#..","..."],"Q":[4,0,".#.","#.#","#.#","###",".##","..."],"R":[4,0,"##.","#.#","###","##.","#.#","..."],"S":[4,0,".##","#..",".#.","..#","##.","..."],"T":[4,0,"###",".#.",".#.",".#.",".#.","..."],"U":[4,0,"#.#","#.#","#.#","#.#",".##","..."],"V":[4,0,"#.#","#.#","#.#",".#.",".#.","..."],"W":[4,0,"#.#","#.#","###","###","#.#","..."],"X":[4,0,"#.#","#.#",".#.","#.#","#.#","..."],"Y":[4,0,"#.#","#.#",".#.",".#.",".#.","..."],"Z":[4,0,"###","..#",".#.","#..","###","..."],"[":[4,0,"###","#..","#..","#..","###","..."],"\\":[4,0,"...","#..",".#.","..#","...","..."],"]":[4,0,"###","..#","..#","..#","###","..."],"^":[4,0,".#.","#.#","...","...","...","..."],"_":[4,0,"...","...","...","...","###","..."],"`":[4,0,"#.",".#","..","..","..",".."],"a":[4,0,"...","##.",".##","#.#","###","..."],"b":[4,0,"#..","##.","#.#","#.#","##.","..."],"c":[4,0,"...",".##","#..","#..",".##","..."],"d":[4,0,"..#",".##","#.#","#.#",".##","..."],"e":[4,0,"...",".##","#.#","##.",".##","..."],"f":[4,0,"..#",".#.","###",".#.",".#.","..."],"g":[4,0,"...",".##","#.#","###","..#",".#."],"h":[4,0,"#..","##.","#.#","#.#","#.#","..."],"i":[4,1,"#",".","#","#","#","."],"j":[4,0,"..#","...","..#","..#","#.#",".#."],"k":[4,0,"#..","#.#","##.","##.","#.#","..."],"l":[4,0,"##.",".#.",".#.",".#.","###","..."],"m":[4,0,"...","###","###","###","#.#","..."],"n":[4,0,"...","##.","#.#","#.#","#.#","..."],"o":[4,0,"...",".#.","#.#","#.#",".#.","..."],"p":[4,0,"...","##.","#.#","#.#","##.","#.."],"q":[4,0,"...",".##","#.#","#.#",".##","..#"],"r":[4,0,"...",".##","#..","#..","#..","..."],"s":[4,0,"...",".##","##.",".##","##.","..."],"t":[4,0,".#.","###",".#.",".#.",".##","..."],"u":[4,0,"...","#.#","#.#","#.#",".##","..."],"v":[4,0,"...","#.#","#.#","###",".#.","..."],"w":[4,0,"...","#.#","###","###","###","..."],"x":[4,0,"...","#.#",".#.",".#.","#.#","..."],"y":[4,0,"...","#.#","#.#",".##","..#",".#."],"z":[4,0,"...","###",".##","##.","###","..."],"{":[4,0,".##",".#.","#..",".#.",".##","..."],"|":[4,1,"#","#",".","#","#","."],"}":[4,0,"##.",".#.","..#",".#.","##.","..."],"~":[4,0,".##","##.","...","...","...","..."],"×":[4,0,"...","#.#",".#.","#.#","...","..."]};
// END generated tom-thumb
// HUD number fonts at native size (digits, $ , . + - X K M B E only): X11 misc-fixed 4x6 and 5x7 (public domain),
// Spleen 5x8 by Frederic Cambus (BSD-2-Clause). Generated by tools/fonts/bdf_to_js.py; rows cropped to the digit height + 1.
// BEGIN generated hud fonts
const MF46={" ":[4,0,".",".",".",".",".","."],"$":[4,0,".#.","###","##.","..#","###",".#."],"+":[4,0,".#.",".#.","###",".#.",".#.","..."],",":[4,0,"..","..","..","..",".#","#."],"-":[4,0,"...","...","###","...","...","..."],".":[4,1,".",".",".",".","#","."],"0":[4,0,".#.","#.#","###","#.#",".#.","..."],"1":[4,0,".#.","##.",".#.",".#.","###","..."],"2":[4,0,".#.","#.#","..#",".#.","###","..."],"3":[4,0,"###","..#",".#.","..#","##.","..."],"4":[4,0,"#.#","#.#","###","..#","..#","..."],"5":[4,0,"###","#..","##.","..#","##.","..."],"6":[4,0,".##","#..","##.","#.#",".#.","..."],"7":[4,0,"###","..#",".#.","#..","#..","..."],"8":[4,0,".##","#.#",".#.","#.#","##.","..."],"9":[4,0,".#.","#.#",".##","..#","##.","..."],"B":[4,0,"##.","#.#","##.","#.#","##.","..."],"E":[4,0,"###","#..","##.","#..","###","..."],"K":[4,0,"#.#","#.#","##.","#.#","#.#","..."],"M":[4,0,"#.#","###","###","#.#","#.#","..."],"X":[4,0,"#.#","#.#",".#.","#.#","#.#","..."],"e":[4,0,"...",".#.","#.#","##.",".##","..."]};
const MF57={" ":[5,0,".",".",".",".",".",".","."],"$":[5,0,".....",".###.","#.#..",".###.","..#.#",".###.","....."],"+":[5,0,".....","..#..","..#..","#####","..#..","..#..","....."],",":[5,1,"...","...","...","...",".##",".#.","#.."],"-":[5,0,"....","....","....","####","....","....","...."],".":[5,1,"..","..","..","..","##","##",".."],"0":[5,1,".#.","#.#","#.#","#.#","#.#",".#.","..."],"1":[5,1,".#.","##.",".#.",".#.",".#.","###","..."],"2":[5,0,".##.","#..#","...#","..#.",".#..","####","...."],"3":[5,0,"####","...#",".##.","...#","#..#",".##.","...."],"4":[5,0,"..#.",".##.","#.#.","####","..#.","..#.","...."],"5":[5,0,"####","#...","###.","...#","#..#",".##.","...."],"6":[5,0,".##.","#...","###.","#..#","#..#",".##.","...."],"7":[5,0,"####","...#","..#.","..#.",".#..",".#..","...."],"8":[5,0,".##.","#..#",".##.","#..#","#..#",".##.","...."],"9":[5,0,".##.","#..#","#..#",".###","...#",".##.","...."],"B":[5,0,"###.","#..#","###.","#..#","#..#","###.","...."],"E":[5,0,"####","#...","###.","#...","#...","####","...."],"K":[5,0,"#..#","#.#.","##..","##..","#.#.","#..#","...."],"M":[5,0,"#..#","####","####","#..#","#..#","#..#","...."],"X":[5,0,"#..#","#..#",".##.",".##.","#..#","#..#","...."],"e":[5,0,"....","....",".##.","#.##","##..",".##.","...."]};
const SP58={" ":[5,0,".",".",".",".",".",".","."],"$":[5,0,".###","#.#.",".##.","..##","..##","###.","..#."],"+":[5,0,".....","..#..","..#..","#####","..#..","..#..","....."],",":[5,1,"..","..","..","..",".#",".#","#."],"-":[5,0,"....","....","....","####","....","....","...."],".":[5,2,".",".",".",".",".","#","."],"0":[5,0,".##.","#..#","#.##","##.#","#..#",".##.","...."],"1":[5,1,".#.","##.",".#.",".#.",".#.","###","..."],"2":[5,0,".##.","#..#","...#",".##.","#...","####","...."],"3":[5,0,".##.","#..#","..#.","...#","#..#",".##.","...."],"4":[5,0,"#...","#.#.","#.#.","####","..#.","..#.","...."],"5":[5,0,"####","#...","###.","...#","...#","###.","...."],"6":[5,0,".##.","#...","###.","#..#","#..#",".##.","...."],"7":[5,0,"####","#..#","...#","..#.",".#..",".#..","...."],"8":[5,0,".##.","#..#",".##.","#..#","#..#",".##.","...."],"9":[5,0,".##.","#..#","#..#",".###","...#",".##.","...."],"B":[5,0,"###.","#..#","###.","#..#","#..#","###.","...."],"E":[5,0,".###","#...","###.","#...","#...",".###","...."],"K":[5,0,"#..#","#..#","###.","#..#","#..#","#..#","...."],"M":[5,0,"#..#","####","####","#..#","#..#","#..#","...."],"X":[5,0,"#..#","#..#",".##.",".##.","#..#","#..#","...."],"e":[5,0,"....",".###","#..#","####","#...",".###","...."]};
// END generated hud fonts
const HF46='HF46',HF57='HF57',HSP58='HSP58',HUDT={HF46:MF46,HF57:MF57,HSP58:SP58},HUDH={HF46:5,HF57:6,HSP58:6};
// per HUD field: preferred font first, then fallbacks; the first one that fits the box with 1-px margins is used
const HUD_FONTS={hud_score:[HSP58,HF57,HF46],hud_chips:[HSP58,HF46],hud_mult:[HSP58,HF46],hud_blind_target:[HF46],hud_money:[HF46],
  hud_hands:[HF57,HF46],hud_discards:[HF57,HF46],hud_ante:[HF57,HF46],hud_round:[HF57,HF46]};
const T5G=new Map();
const t5=(ch,scale=1)=>tglyph(T5,'t5',ch,scale),tt=ch=>tglyph(TT,'tt',ch,1);
function tglyph(T,id,ch,scale=1){const e=T[ch];if(!e)return null;const k=id+ch+'|'+scale;if(!T5G.has(k)){const[adv,lb,...rows]=e,r=rows.map(x=>'.'.repeat(lb)+x),w=r[0].length;
  const g=scale===1?r:r.flatMap(x=>Array(scale).fill([...x].map(c=>c.repeat(scale)).join('')));T5G.set(k,{g,kern:(adv-w)*scale-1})}return T5G.get(k)}
const N35={A:['.#.','#.#','###','#.#','#.#'],B:['##.','#.#','##.','#.#','##.'],C:['.##','#..','#..','#..','.##'],D:['##.','#.#','#.#','#.#','##.'],
 E:['###','#..','##.','#..','###'],F:['###','#..','##.','#..','#..'],G:['.##','#..','#.#','#.#','.##'],H:['#.#','#.#','###','#.#','#.#'],I:['#','#','#','#','#'],
 J:['..#','..#','..#','#.#','.#.'],K:['#.#','#.#','##.','#.#','#.#'],L:['#..','#..','#..','#..','###'],M:['#...#','##.##','#.#.#','#...#','#...#'],
 N:['#..#','##.#','#.##','#..#','#..#'],O:['.#.','#.#','#.#','#.#','.#.'],P:['##.','#.#','##.','#..','#..'],Q:['.#.','#.#','#.#','##.','.##'],
 R:['##.','#.#','##.','#.#','#.#'],S:['.##','#..','.#.','..#','##.'],T:['###','.#.','.#.','.#.','.#.'],U:['#.#','#.#','#.#','#.#','###'],
 V:['#.#','#.#','#.#','#.#','.#.'],W:['#...#','#...#','#.#.#','##.##','#...#'],X:['#.#','.#.','.#.','.#.','#.#'],Y:['#.#','#.#','.#.','.#.','.#.'],
 Z:['###','..#','.#.','#..','###'],' ':['.','.','.','.','.'],'.':['.','.','.','.','#'],':':['.','#','.','#','.'],'·':['.','.','#','.','.'],',':['.','.','.','#','#'],
 '!':['#','#','#','.','#'],"'":['#','#','.','.','.'],'(':['.#','#.','#.','#.','.#'],')':['#.','.#','.#','.#','#.'],'/':['..#','..#','.#.','#..','#..'],
 '%':['#.#','..#','.#.','#..','#.#'],'$':['.##','##.','.#.','.##','##.'],'?':['##.','..#','.#.','...','.#.'],'#':['#.#','###','#.#','###','#.#'],
 '<':['..#','.#.','#..','.#.','..#'],'>':['#..','.#.','..#','.#.','#..'],'[':['##','#.','#.','#.','##'],']':['##','.#','.#','.#','##'],'_':['...','...','...','...','###'],
 '"':['#.#','#.#','...','...','...'],'×':['...','#.#','.#.','#.#','...'],
 '♠':['.#.','###','###','.#.','###'],'♥':['#.#','###','###','.#.','...'],'♦':['.#.','###','.#.','...','...'],'♣':['###','###','.#.','###','...']};
// digits: clock style kept (segments), 1 is hooked, 3 flat-topped, 4 open, 7 plain hook-free
const N35D={1:['.#','##','.#','.#','.#'],'+':['...','.#.','###','.#.','...'],'-':['...','...','###','...','...'],X:['...','#.#','.#.','#.#','...'],'.':['.','.','.','.','#'],',':['.','.','.','#','#'],
 4:['#.#','#.#','###','..#','..#'],3:['###','..#','.##','..#','###'],7:['###','..#','..#','.#.','.#.']};
const LIG10=['#','#','#','#','#'];
const KERN={LT:-1,TA:-1,AT:-1,AV:-1,VA:-1,LV:-1,LY:-1,TJ:-1,'T.':-1,'P.':-1,'F.':-1,'1X':-1,'1.':-1,'·':0};
function glyphsOld(t,font){const out=[];const A=[...t];A.forEach((ch,i)=>{const nx=A[i+1]||'',pv=A[i-1]||'';
  if(font===SEG57){if(SEG.b[ch]){out.push({g:SEG.b[ch],dy:0});return}const g=SEG.s[ch]||g35(ch);out.push({g,dy:2});return}
  if(font===F57){out.push({g:F57[ch]||F57[1],dy:0});return}
  const num=/[0-9]/.test(ch)||('+-.,'.includes(ch)&&(/[0-9]/.test(nx)||/[0-9]/.test(pv)))||(ch==='X'&&/[0-9]/.test(nx));
  if(num||(font===RANK&&'AJQK'.includes(ch))){out.push({g:SEG.s[ch],dy:0});return}
  out.push({g:g35(ch),dy:0})});return out}
function glyphsNew(t,font){const out=[],A=[...t];
  for(let i=0;i<A.length;i++){const ch=A[i],nx=A[i+1]||'',pv=A[i-1]||'';let rec;
    if(font===SEG57){if(SEG.b[ch])rec={g:SEG.b[ch],dy:0,big:1};else rec={g:N35[ch]||N35D[ch]||g35(ch),dy:2}}
    else if(font===F57)rec={g:F57[ch]||F57[1],dy:0,big:1};
    else{const num=/[0-9]/.test(ch)||('+-.,'.includes(ch)&&(/[0-9]/.test(nx)||/[0-9]/.test(pv)))||(ch==='X'&&/[0-9]/.test(nx));
      if(ch==='1'&&nx==='0')rec={g:LIG10,dy:0};  // compact 10: plain 1-px 1 before 0
      else if(num)rec={g:N35D[ch]||SEG.s[ch],dy:0};
      else rec={g:N35[ch]||g35(ch),dy:0}}
    const pair=ch+(A[i+1]||'');rec.kern=KERN[pair]||0;out.push(rec)}
  return out}
// Tiny5 everywhere except: card rank "10" (6 px in Tiny5, the rank box is 5) uses our compact 10; HUD numbers (SEG57) keep the
// 5x7 clock digits (Tiny5 at 2x is 10 px tall, the HUD boxes are 9); big end-box text (F57) is Tiny5 at 2x.
function glyphsT5(t,font){if(font===RANK&&t==='10')return glyphsNew(t,font);
  if(font===SEG57){return[...t].map(ch=>{if(SEG.b[ch])return glyphsNew(ch,font)[0];const r=t5(ch);return r?{g:r.g,dy:2,kern:r.kern}:glyphsNew(ch,font)[0]})}
  const sc=font===F57?2:1,out=[],A=[...t];
  for(let i=0;i<A.length;i++){const ch=A[i],r=t5(ch,sc);const rec=r?{g:r.g,dy:0,kern:r.kern,big:sc>1}:glyphsNew(ch,font)[0];rec.kern=(rec.kern||0)+(KERN[ch+(A[i+1]||'')]||0)*sc;out.push(rec)}return out}
// 'real' (default): one native-size font per text size, never scaled except the deliberate 2x end-box title.
//  3x5 text (labels, tooltips, hand names, pops, buttons, card ranks): Tom Thumb; card-rank "10" (7 px in Tom Thumb) keeps our compact 10;
//  glyphs Tom Thumb lacks (· suits ×) fall back to ours; HUD numbers: our 5x7 clock digits; end-box title: Tiny5 at 2x.
function glyphsReal(t,font){if(HUDT[font])return[...t].map(ch=>{const r=tglyph(HUDT[font],font,ch,1)||tglyph(MF46,'HF46',ch,1);return r?{g:r.g,dy:0,kern:r.kern}:glyphsNew(ch,F35)[0]});if(font===F57)return glyphsT5(t,font);if(font===RANK&&t==='10')return glyphsNew(t,font);
  if(font===SEG57)return[...t].map(ch=>{if(SEG.b[ch])return glyphsNew(ch,font)[0];const r=tt(ch);return r?{g:r.g,dy:2,kern:r.kern}:glyphsNew(ch,font)[0]});
  const A=[...t];return A.map((ch,i)=>{const r=tt(ch),rec=r?{g:r.g,dy:0,kern:r.kern}:glyphsNew(ch,font)[0];return{...rec,kern:(rec.kern||0)+(r?0:0)}})}
const glyphs=(t,font)=>HUDT[font]?glyphsReal(t,font):FONT.mode==='old'?glyphsOld(t,font):FONT.mode==='tiny5'?glyphsT5(t,font):FONT.mode==='real'?glyphsReal(t,font):glyphsNew(t,font);
const fontH=font=>HUDH[font]||((FONT.mode==='tiny5'||FONT.mode==='real')&&font===F57?10:font===F57||font===SEG57?7:5);
const textW=(t,font,k=1)=>glyphs(t,font).reduce((a,o)=>a+(o.g[0].length+1+(o.kern||0))*k,0)-k;
function ntext(s,t,x,y,font,k,c){  // 1-bit: '#' cells get the text colour, everything else is left untouched
  for(const o of glyphs(t,font)){const{g,dy}=o;
    g.forEach((row,r)=>[...row].forEach((v,col)=>{const cc=v==='#'?c:null;
      if(cc!==null)for(let a=0;a<k;a++)for(let b=0;b<k;b++){const X=x+col*k+b,Y=y+(r+dy)*k+a;if(X>=0&&Y>=0&&X<s.w&&Y<s.h)s.p[Y*s.w+X]=cc}}));
    x+=(g[0].length+1+(o.kern||0))*k}}
const ctr=(x,W,w)=>x+Math.floor((W-w)/2); // whole-pixel centring; an odd leftover pixel goes right
function text(s,t,x,y,k,c){ntext(s,t,x,y,F57,k,c)}
function wrap(t,max){const out=[];let cur='';for(const w of t.split(' ')){if(cur&&(cur+' '+w).length>max){out.push(cur);cur=w}else cur=cur?cur+' '+w:w}if(cur)out.push(cur);return out.length?out:['']}

// ================= suits =================
const SUIT={H:{c:P.r},D:{c:P.e},C:{c:P.b},S:{c:P.d}};
const PIP6={H:['.#..#.','######','######','.####.','..##..','......'],D:['..##..','.####.','######','######','.####.','..##..'],C:['.####.','.####.','######','######','..##..','.####.'],S:['..##..','.####.','######','######','..##..','.####.']};
const CARD_ZONES={rank:[2,2,5,5],pip:[3,8,6,6]}; // 12x16 card: x,y,w,h
function bbox(rows){let x0=99,y0=99,x1=-1,y1=-1;rows.forEach((r,y)=>[...r].forEach((v,x)=>{if(v==='#'){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}}));return{x0,y0,w:x1-x0+1,h:y1-y0+1}}
function pipAt(s,suit,[x,y,w,h],col){const g=PIP6[suit],b=bbox(g);nmap(s,g.map(r=>r.replace(/#/g,'X')),ctr(x,w,b.w)-b.x0,ctr(y,h,b.h)-b.y0,{X:col??SUIT[suit].c})}

const dpr=()=>window.devicePixelRatio||1;
const tagSprite=(t,kind)=>{const col={c:P.b,m:P.r,x:P.r,$:P.y,s:P.y}[kind]||P.w,w=textW(t,F35)+2,s=mk(w,7);s.p.fill(P.o);ntext(s,t,1,1,F35,1,col,P.o);return s};
// ================= LAYOUT (game units) =================
// From the local game source: card sizes (globals), card-area sizes (start_run) and positions
// (set_screen_positions); room = tile area + padding (init_window). Positions are in tile units, offset by pad.
const CW=2.4*35/41,CH=2.4*47/41,UNIT=12/CW; // one 12px card = one card width
const LAYOUT=(()=>{const L={room:{w:20+2*1,h:11.5+2*0.7},pad:{x:1,y:0.7}};
  L.hand={x:20-6*CW-2.85,y:11.5-0.95*CH,w:6*CW,h:0.95*CH};
  L.play={x:L.hand.x+(6*CW-5.3*CW)/2,y:L.hand.y-3.6,w:5.3*CW,h:0.95*CH};
  L.jokers={x:L.hand.x-0.1,y:0,w:4.9*CW,h:0.95*CH};
  L.consumeables={x:L.jokers.x+L.jokers.w+0.2,y:0,w:2.3*CW,h:0.95*CH};
  L.deck={x:20-1.1*CW-0.5,y:11.5-0.95*CH,w:1.1*CW,h:0.95*CH};
  L.sidebar={x:-0.8,y:-0.55,w:5.3,h:12.65}; // this mockup's own HUD, in the free column left of the card areas
  return L})();
// The page's own default layout, in the same schema a local layout.json uses (rects [x,y,w,h] in game units,
// origin = room top-left). Card areas come from the derivation above; HUD and buttons are this mockup's own design.
const toG=a=>a.map(v=>+(v/UNIT).toFixed(4));
const DEFAULT_LAYOUT=(()=>{const r={};for(const k of['hand','play','jokers','consumeables','deck']){const a=LAYOUT[k];r[k]=[a.x+LAYOUT.pad.x,a.y+LAYOUT.pad.y,a.w,a.h]}
  Object.assign(r,{hud_panel:toG([1,1,31,78]),hud_blind_target:toG([3,3,27,7]),hud_score:toG([3,12,27,9]),hud_hand_name:toG([3,23,27,11]),
    hud_chips:toG([3,36,13,9]),hud_mult:toG([17,36,13,9]),hud_hands:toG([3,48,13,9]),hud_discards:toG([17,48,13,9]),hud_money:toG([3,59,27,7]),
    hud_ante:toG([3,68,13,9]),hud_round:toG([17,68,13,9]),btn_play:toG([34,73,35,6]),btn_discard:toG([71,73,35,6])});
  return{version:1,units:'game',room:{w:LAYOUT.room.w,h:80/UNIT},card:{w:CW,h:CH},screens:{round:r}}})();
let ACT=DEFAULT_LAYOUT,SW=0,SH=0,RL={},HX=0;
// Horizontal breathing room: the play field is this much wider than the game's proportions; card size stays 12x16.
const H_STRETCH=1.35,HUD_FIXED=/^(hud_|btn_run_info$|btn_options$)/;
// Card areas: a 12x16 card plus AREA_PAD px on every side, same centre as the source rect (the game rects come out 15 px tall at 1/6,
// one short of a card). Outlines are drawn on the box's own edge pixels (exclusive end: x..x+w-1).
const AREA_PAD=2;
const inner=r=>r.h>=16+2*AREA_PAD&&r.w>=12+2*AREA_PAD?{x:r.x+AREA_PAD,y:r.y,w:r.w-2*AREA_PAD,h:r.h}:r;  // keep cards off the outline
function cardArea(r){if(!r)return r;const H=16+2*AREA_PAD,W=12+2*AREA_PAD,h=Math.max(H,r.h),w=Math.max(W,r.w);return{x:r.x-Math.floor((w-r.w)/2),y:Math.floor((2*r.y+r.h-h)/2),w,h}}
const stretchX=x=>Math.round(HX+(x-HX)*H_STRETCH);
function stretchR(r){if(!r)return r;const x=stretchX(r.x);return{x,y:r.y,w:Math.max(1,stretchX(r.x+r.w)-x),h:r.h}}
function applyLayout(L){const U=12/((L.card&&L.card.w)||CW),R=(L.screens&&L.screens.round)||{};ACT=L;SW=Math.max(40,Math.min(400,Math.round(L.room.w*U)));SH=Math.max(30,Math.min(300,Math.round(L.room.h*U)));RL={};
  for(const[k,a]of Object.entries(R))if(Array.isArray(a)&&a.length===4&&a.every(Number.isFinite))RL[k]={x:Math.round(a[0]*U),y:Math.round(a[1]*U),w:Math.max(1,Math.round(a[2]*U)),h:Math.max(1,Math.round(a[3]*U))};
  for(const k of['hand','play','jokers','consumeables','deck'])if(!RL[k]){const a=DEFAULT_LAYOUT.screens.round[k];RL[k]={x:Math.round(a[0]*UNIT),y:Math.round(a[1]*UNIT),w:Math.round(a[2]*UNIT),h:Math.round(a[3]*UNIT)}}
  // widen the play field (everything right of the HUD sidebar) by H_STRETCH; the HUD keeps its width
  HX=RL.hud_panel?RL.hud_panel.x+RL.hud_panel.w:0;for(const k of Object.keys(RL))if(!HUD_FIXED.test(k))RL[k]=stretchR(RL[k]);SW=stretchX(SW);
  for(const k of['hand','play','jokers','consumeables','deck'])RL[k]=cardArea(RL[k])}
applyLayout(DEFAULT_LAYOUT);
const BB=new WeakMap();function obox(s){if(!BB.has(s)){let x0=s.w,y0=s.h,x1=-1,y1=-1;for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++)if((s.p[y*s.w+x]>>>24)>=128){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}BB.set(s,x1<0?{x0:0,y0:0,w:s.w,h:s.h}:{x0,y0,w:x1-x0+1,h:y1-y0+1})}return BB.get(s)}
function blitC(d,s,x,y){const b=obox(s);blit(d,s,ctr(x,12,b.w)-b.x0,ctr(y,16,b.h)-b.y0)} // centre opaque art in its 12x16 cell
function blit(d,s,x,y){for(let j=0;j<s.h;j++){const Y=y+j;if(Y<0||Y>=d.h)continue;for(let i=0;i<s.w;i++){const X=x+i,v=s.p[j*s.w+i];if(X>=0&&X<d.w&&(v>>>24)>=128)d.p[Y*d.w+X]=v}}}
function fillR(d,x,y,w,h,c){const x0=Math.max(0,x),x1=Math.min(d.w,x+w),y1=Math.min(d.h,y+h);if(x1>x0)for(let j=Math.max(0,y);j<y1;j++){const r=j*d.w;if(x1-x0<8)for(let i=x0;i<x1;i++)d.p[r+i]=c;else d.p.fill(c,r+x0,r+x1)}}
function dotR(d,r,c){for(let i=r.x;i<r.x+r.w;i+=2){fillR(d,i,r.y,1,1,c);fillR(d,i,r.y+r.h-1,1,1,c)}for(let j=r.y;j<r.y+r.h;j+=2){fillR(d,r.x,j,1,1,c);fillR(d,r.x+r.w-1,j,1,1,c)}}
// Rounded corners: the 4 corner pixels of a card's opaque box are transparent (no border drawn over them).
const RND=new WeakMap();
function rounded(s){if(!s)return s;if(RND.has(s))return RND.get(s);let x0=s.w,y0=s.h,x1=-1,y1=-1;for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++)if((s.p[y*s.w+x]>>>24)>=128){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const o=mk(s.w,s.h);o.p.set(s.p);if(x1>x0&&y1>y0)for(const[x,y]of[[x0,y0],[x1,y0],[x0,y1],[x1,y1]])o.p[y*s.w+x]=0;RND.set(s,o);RND.set(o,o);return o}
const fit=(n,maxW)=>{let t=Math.round(n).toLocaleString('en-US');if(textW(t,F35)<=maxW)return t;t=String(Math.round(n));if(textW(t,F35)<=maxW)return t;for(const[d,u]of[[1e3,'K'],[1e6,'M'],[1e9,'B']]){t=Math.round(n/d)+u;if(textW(t,F35)<=maxW)return t}return t};
const FELT1=u32('#1d5040'),FELT2=u32('#1a4a3b'),GUIDE=u32('#3f7a66'),PANEL=u32('#0d1218'),PANEL2=u32('#16202a');
function txt(d,t,x,y,c){ntext(d,t,x,y,F35,1,c)}
function down(src,tw,th){const d=mk(tw,th);d.dom=d.p;const _=0,fx=src.w/tw,fy=src.h/th;for(let y=0;y<th;y++)for(let x=0;x<tw;x++)d.p[y*tw+x]=src.p[Math.min(src.h-1,Math.floor((y+.5)*fy))*src.w+Math.min(src.w-1,Math.floor((x+.5)*fx))];return d}
const luma=c=>(c&255)*.299+((c>>>8)&255)*.587+((c>>>16)&255)*.114;
function contrast(a,b){const ta=(a>>>24)<128,tb=(b>>>24)<128;if(ta||tb)return ta===tb?0:1;
  const d=Math.max(Math.abs((a&255)-(b&255)),Math.abs(((a>>>8)&255)-((b>>>8)&255)),Math.abs(((a>>>16)&255)-((b>>>16)&255)));return Math.max(Math.abs(luma(a)-luma(b)),d*.8)/255}
const norm=c=>(c>>>24)<128?0:(c|0xff000000)>>>0;
function smartDown(src,tw,th,thr=.15,minC=.25){const d=mk(tw,th),dom=new Uint32Array(tw*th),flag=new Uint8Array(tw*th),fx=src.w/tw,fy=src.h/th;
  for(let ty=0;ty<th;ty++)for(let tx=0;tx<tw;tx++){const x0=Math.floor(tx*fx),x1=Math.max(x0+1,Math.floor((tx+1)*fx)),y0=Math.floor(ty*fy),y1=Math.max(y0+1,Math.floor((ty+1)*fy));
    const cnt=new Map();let n=0;for(let y=y0;y<Math.min(y1,src.h);y++)for(let x=x0;x<Math.min(x1,src.w);x++){const c=norm(src.p[y*src.w+x]);cnt.set(c,(cnt.get(c)||0)+1);n++}
    let D=0,Dn=-1;for(const[c,k]of cnt)if(k>Dn){D=c;Dn=k}
    let M=null,Mc=0;for(const[c,k]of cnt){if(c===D||k/n<thr)continue;const ct=contrast(c,D);if(ct>=minC&&ct>Mc){M=c;Mc=ct}}
    const i=ty*tw+tx;dom[i]=D;if(M!==null){d.p[i]=M;flag[i]=1}else d.p[i]=D}
  // cleanup: drop isolated rule-made pixels, keep connected stroke runs
  const out=d.p.slice();for(let y=0;y<th;y++)for(let x=0;x<tw;x++){const i=y*tw+x;if(!flag[i])continue;let nb=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const X=x+dx,Y=y+dy;const v=(X>=0&&Y>=0&&X<tw&&Y<th)?d.p[Y*tw+X]:0;if(v===d.p[i])nb++}
    if(!nb)out[i]=dom[i]}
  d.p=out;d.dom=dom;return d}
// ================= semantic stamping =================
function zoneBg(s,[x,y,w,h]){const cnt=new Map();for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){if(i<0||j<0||i>=s.w||j>=s.h)continue;const c=s.p[j*s.w+i];cnt.set(c,(cnt.get(c)||0)+1)}let b=0,n=-1;for(const[c,k]of cnt)if(k>n){b=c;n=k}return b}
function zoneInk(s,z,bg){const cnt=new Map();const[x,y,w,h]=z;for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){if(i<0||j<0||i>=s.w||j>=s.h)continue;const c=s.p[j*s.w+i];if(c!==bg&&(c>>>24))cnt.set(c,(cnt.get(c)||0)+1)}let b=null,n=0;for(const[c,k]of cnt)if(k>n&&contrast(c,bg)>=.25){b=c;n=k}return b}
function stamp(s,z,str,col,rot=false,font=F35){if(!str)return;let[x,y,w,h]=z;const tw=textW(str,font);if(tw>w){if(rot)x-=tw-w;w=tw}
  const bg=zoneBg(s.dom?{w:s.w,h:s.h,p:s.dom}:s,[x,y,w,h]),ink=col??zoneInk(s,[x,y,w,h],bg)??(luma(bg)>128?O:P.w);
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(i>=0&&j>=0&&i<s.w&&j<s.h)s.p[j*s.w+i]=bg;
  const t=mk(w,h);ntext(t,str,font===RANK?0:Math.floor((w-tw)/2),Math.max(0,Math.floor((h-5)/2)),font,1,1);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const v=rot?t.p[(h-1-j)*w+(w-1-i)]:t.p[j*w+i];if(v){const X=x+i,Y=y+j;if(X>=0&&Y>=0&&X<s.w&&Y<s.h)s.p[Y*s.w+X]=ink}}}

let PACK=null;
function packCell(id){const e=PACK.sprites[id];if(!e)return null;const{cw,ch}=PACK,s=mk(cw,ch);for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const X=e.col*cw+x,Y=e.row*ch+y;s.p[y*cw+x]=X<PACK.w&&Y<PACK.h?PACK.px[Y*PACK.w+X]:0}return s}
const cache=new Map();

// Hand names in the 3x5 font: whole if it fits, else word-wrapped, else a short form (also wrapped), else cut.
const HAND_SHORT={'THREE OF A KIND':'3 KIND','FOUR OF A KIND':'4 KIND','FIVE OF A KIND':'5 KIND','STRAIGHT FLUSH':'STRGHT FLUSH','STRAIGHT':'STRGHT','FLUSH HOUSE':'FLUSH HOUSE','FLUSH FIVE':'FLUSH 5','TWO PAIR':'2 PAIR','ROYAL FLUSH':'ROYAL FLUSH'};
const HAND_TINY={'STRAIGHT FLUSH':'ST FL','FLUSH HOUSE':'FL HSE','FLUSH FIVE':'FL 5','FULL HOUSE':'FULL H','HIGH CARD':'HIGH','ROYAL FLUSH':'ROY FL'};
function handLines(name,maxW,maxLines){const fits=l=>l.every(t=>textW(t,F35)<=maxW)&&l.length<=maxLines;
  const wrapW=t=>{const out=[];let cur='';for(const w of t.split(' ')){const c=cur?cur+' '+w:w;if(textW(c,F35)<=maxW||!cur)cur=c;else{out.push(cur);cur=w}}if(cur)out.push(cur);return out};
  const n=name.toUpperCase(),sh=HAND_SHORT[n]||n;const ti=HAND_TINY[n]||sh;for(const c of[[n],wrapW(n),[sh],wrapW(sh),[ti]])if(fits(c))return c;
  let t=ti;while(t.length>1&&textW(t,F35)>maxW)t=t.slice(0,-1);return[t]}
// HUD from layout rects: bare numbers in coloured boxes, no text labels. v={target,score,name,chips,mult,hands,disc,money,ante,round}
function drawHud(d,v){
  // HUD: bare numbers in coloured boxes, placed by element rect (no text labels)
  const E=k=>RL[k],num=(k,t,box,col)=>{const r=E(k);if(!r)return;if(box!==null)fillR(d,r.x,r.y,r.w,r.h,box);
    let f=SEG57;if(FONT.mode==='real'&&HUD_FONTS[k]){const ch=HUD_FONTS[k].filter(c=>HUDH[c]<=r.h-2);f=ch.find(c=>textW(t,c)<=r.w-2)||ch[ch.length-1]||HF46;if(textW(t,f)>r.w-2&&/^[0-9.]+$/.test(t)){const n=+t;for(const c of ch){f=c;t=fit(n,r.w-2);if(textW(t,c)<=r.w-2)break}}}
    else{if(textW(t,f)>r.w-2||r.h<8)f=F35;if(textW(t,f)>r.w-2&&/^[0-9.]+$/.test(t))t=fit(+t,r.w-2)}const h=fontH(f);ntext(d,t,ctr(r.x,r.w,textW(t,f)),ctr(r.y,r.h,h),f,1,col,box??PANEL)};
  if(E('hud_panel')){const r=E('hud_panel');fillR(d,r.x,r.y,r.w,r.h,PANEL)}
  if(E('hud_blind')){const r=E('hud_blind');fillR(d,r.x,r.y,r.w,r.h,PANEL2)}
  num('hud_blind_target',String(v.target),null,P.r);
  num('hud_score',String(Math.round(v.score)),PANEL2,P.y);
  if(E('hud_hand_name')){const r=E('hud_hand_name'),hl=handLines(v.name||'',r.w-2,Math.max(1,Math.floor((r.h+1)/6))),ty=ctr(r.y,r.h,hl.length*6-1);hl.forEach((l,i)=>txt(d,l,ctr(r.x,r.w,textW(l,F35)),ty+i*6,P.c))}
  num('hud_chips',String(Math.round(v.chips*10)/10),P.b,P.w);num('hud_mult',String(Math.round(v.mult*10)/10),P.r,P.w);
  num('hud_hands',String(v.hands),P.b,P.w);num('hud_discards',String(v.disc),P.r,P.w);
  num('hud_money','$'+v.money,null,P.y);num('hud_ante',String(v.ante),P.e,P.w);num('hud_round',String(v.round),P.e,P.w);
  const icon=(k,box,rows)=>{const r=E(k);if(!r)return;const dy=btnFace(d,r,box,k);const w=rows[0].length,h=rows.length;nmap(d,rows,ctr(r.x,r.w,w),ctr(r.y,r.h-1,h)+dy,{'#':P.w})};
  if(v.phase&&v.phase!=='round')return;  // play/sort/discard only while a hand is being played
  icon('btn_play',P.b,['#..','##.','###','##.','#..'].slice(0,Math.min(5,(E('btn_play')||{h:5}).h)));
  icon('btn_discard',P.r,['#...#','.#.#.','..#..','.#.#.','#...#'].slice(0,Math.min(5,(E('btn_discard')||{h:5}).h)));
  if(E('btn_sort'))icon('btn_sort',P.G,['...']);
}

// ================= animation: event clock vs on-screen time =================
// Speed only shortens the gaps between events (the event clock). Every visual keeps a minimum real-time
// duration, so at 64x effects overlap instead of vanishing. Tune here.
const ANIM={
  base:{move:360,dance:280,tag:900,count:700,flip:260,bg:500,press:200},  // ms at 1x
  min:{move:80,dance:120,tag:250,count:120,flip:120,bg:200,press:100},    // floor in real ms, whatever the speed
  maxSpeed:{flip:2,press:2},  // never faster than this multiple of 1x; at higher speeds these overlap following events instead
  dance:2,        // bounce height in px
  maxTags:8,      // live number pops; oldest dropped first
  stack:[[0,0],[0,-6],[0,-12]],  // offsets for pops sharing an anchor (vertical, so they stay over their card)
};
const adur=(k,speed)=>Math.max(ANIM.min[k],ANIM.base[k]/Math.max(1,Math.min(speed,ANIM.maxSpeed[k]??Infinity)));
// Card objects: {x,y} integer, tween from wherever they are now (retarget, never queue, never snap).
function animObj(o,now){
  if(o.moving){const u=now<o.t0?0:Math.min(1,(now-o.t0)/o.dur),e=1-(1-u)**3;o.x=Math.round(o.sx+(o.tx-o.sx)*e);o.y=Math.round(o.sy+(o.ty-o.sy)*e);if(u>=1){o.x=o.tx;o.y=o.ty;o.moving=false}}
  if(o.flip&&now>=o.flip.t0+o.flip.dur){o.face=o.flip.to;o.flip=null}
  o.dy=0;if(o.dance){const u=(now-o.dance.t0)/o.dance.dur;if(u>=1)o.dance=null;else if(u>0)o.dy=-Math.round(ANIM.dance*Math.sin(Math.PI*u))}}
function animMove(o,x,y,speed,delayMs=0,now=performance.now()){
  if(o.tx===x&&o.ty===y&&(o.moving||(o.x===x&&o.y===y)))return;
  animObj(o,now);o.sx=o.x;o.sy=o.y;o.tx=x;o.ty=y;o.t0=now+(o.moving?0:delayMs);o.dur=adur('move',speed);o.moving=true}
function animSnap(o,x,y){o.x=o.sx=o.tx=x;o.y=o.sy=o.ty=y;o.moving=false}
function animDance(o,speed,now=performance.now()){if(o)o.dance={t0:now,dur:adur('dance',speed)}}
// Button presses: pressBtn(key) when the replay performs that button's action, just before its effects.
// The button sinks 1 px (its 1-px dark bottom edge disappears) and darkens for the first 60%, then springs back.
// Presses live in PRESS_OF() (a page can return per-table state); they never delay events.
const PRESS_DEF={};let PRESS_OF=()=>PRESS_DEF;
function pressBtn(key,speed,now=performance.now()){PRESS_OF()[key]={t0:now,dur:adur('press',speed)}}
function pressed(key,now=performance.now()){const p=PRESS_OF()[key];if(!p)return false;const u=(now-p.t0)/p.dur;if(u>=1){delete PRESS_OF()[key];return false}return u<.6}
const pressBusy=(now=performance.now())=>Object.values(PRESS_OF()).some(p=>now-p.t0<p.dur);
// button body: normal = fill + 1-px darker bottom edge; pressed = 1 px lower, no edge, darker fill. Returns the content y offset.
function btnFace(d,r,box,key){if(pressed(key)){fillR(d,r.x,r.y+1,r.w,r.h-1,mixC(box,0xff000000,.3));return 1}fillR(d,r.x,r.y,r.w,r.h-1,box);fillR(d,r.x,r.y+r.h-1,r.w,1,mixC(box,0xff000000,.45));return 0}
const animBusy=(objs,tags,now=performance.now())=>tags.length>0||pressBusy(now)||objs.some(o=>o.moving||o.flip||(o.dance&&now-o.dance.t0<o.dance.dur));
// Number pops: overlap, stack per anchor, capped; the oldest go first when they pile up.
function tagAdd(tags,x,y,text,kind,speed,anchor,now=performance.now()){
  const live=tags.filter(t=>t.anchor===anchor&&now-t.t0<t.life).length,o=ANIM.stack[live%ANIM.stack.length];
  tags.push({x:x+o[0],y:y+o[1],text,kind,anchor,t0:now,life:adur('tag',speed)});
  while(tags.length>ANIM.maxTags)tags.shift()}
function tagDraw(d,tags,now=performance.now()){
  for(let i=tags.length-1;i>=0;i--)if(now-tags[i].t0>=tags[i].life)tags.splice(i,1);
  for(const t of tags){const sp=tagSprite(t.text,t.kind),k=Math.min(3,Math.floor(4*(now-t.t0)/t.life));
    blit(d,sp,Math.max(0,Math.min(d.w-sp.w,t.x-Math.floor(sp.w/2))),Math.max(0,Math.min(d.h-sp.h,t.y-k)))}}
// Count-up runs alongside everything else.
function countTo(c,to,speed,now=performance.now()){c.from=countVal(c,now);c.to=to;c.t0=now;c.dur=adur('count',speed)}
function countVal(c,now=performance.now()){if(c.to===undefined)return c.from||0;if(!c.dur)return c.to;const u=Math.min(1,(now-c.t0)/c.dur);return c.from+(c.to-c.from)*(1-(1-u)**3)}

// ================= local layout sanity =================
// A local layout.json keeps the published round screen (HUD, hand, play, buttons) unless its rects pass basic checks;
// the other screens (shop, blind select, cash-out, pack) come from it, clipped to the room.
function localLayout(L){
  const out=JSON.parse(JSON.stringify(DEFAULT_LAYOUT)),rw=out.room.w,rh=out.room.h;out.screens=out.screens||{};
  const ok=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&a[2]>0&&a[3]>0&&a[0]>=-.01&&a[1]>=-.01&&a[0]<rw&&a[1]<rh;
  const clip=a=>[a[0],a[1],Math.min(a[2],rw-a[0]),Math.min(a[3],rh-a[1])];
  for(const[scr,rects]of Object.entries((L&&L.screens)||{})){if(scr==='round')continue;const t={};for(const[k,a]of Object.entries(rects))if(ok(a))t[k]=clip(a);out.screens[scr]=t}
  return out}
// ================= card outline =================
// Sheet card fronts are opaque to the cell edge; a dark rim (corners cut) keeps overlapping cards readable.
function cardRim(s){const o=mk(s.w,s.h);o.p.set(s.p);const b=obox(s);
  for(let y=b.y0;y<b.y0+b.h;y++)for(let x=b.x0;x<b.x0+b.w;x++){const edge=x===b.x0||y===b.y0||x===b.x0+b.w-1||y===b.y0+b.h-1;if(!edge)continue;
    const corner=(x===b.x0||x===b.x0+b.w-1)&&(y===b.y0||y===b.y0+b.h-1);o.p[y*s.w+x]=corner?0:P.o}
  return o}
// ================= phase screens: boxes + buttons (colour, icon, number; no words) =================
function slotBox(d,x,y,c){fillR(d,x,y,12,1,c);fillR(d,x,y+15,12,1,c);fillR(d,x,y,1,16,c);fillR(d,x+11,y,1,16,c)}
function slotXY(r,n,i){const sp=n>1?Math.min(13,Math.floor((r.w-12)/(n-1))):0,tot=sp*(n-1)+12;return{x:ctr(r.x,r.w,tot)+i*sp,y:ctr(r.y,r.h,16)}}
function btnBox(d,r,box,t,col,font,key){if(!r)return;const dy=key?btnFace(d,r,box,key):(fillR(d,r.x,r.y,r.w,r.h,box),0);if(t){let f=font||SEG57;if(textW(t,f)>r.w-2||r.h<8)f=F35;const h=f===F35?5:7;ntext(d,t,ctr(r.x,r.w,textW(t,f)),ctr(r.y,r.h-(key?1:0),h)+dy,f,1,col)}}
// R(key) -> px rect for this screen. v: {slots:{area:n}, reroll, cash, blinds:{small:{state},...}}
function drawScreen(d,screen,R,v={}){
  if(screen==='shop'){const pn=R('panel');if(pn)fillR(d,pn.x,pn.y,pn.w,pn.h,PANEL);
    for(const[a,k]of[['shop_jokers','shop_jokers'],['shop_vouchers','shop_vouchers'],['shop_booster','shop_boosters']]){const r=R(k);if(!r)continue;fillR(d,r.x,r.y,r.w,r.h,PANEL2);const n=(v.slots&&v.slots[a])||1;for(let i=0;i<n;i++){const p=slotXY(r,n,i);slotBox(d,p.x,p.y,GUIDE)}}
    btnBox(d,R('btn_next_round'),P.r,'>',P.w,F35,'btn_next_round');btnBox(d,R('btn_reroll'),P.g,'$'+(v.reroll??5),P.y,undefined,'btn_reroll')}
  if(screen==='pack'){const r=R('pack_cards');if(r)dotR(d,r,P.y);btnBox(d,R('btn_skip'),P.G,'>',P.w,F35,'btn_skip')}
  if(screen==='cash'){const pn=R('panel');if(pn)fillR(d,pn.x,pn.y,pn.w,pn.h,PANEL);btnBox(d,R('btn_cash_out'),P.e,'$'+(v.cash??0),P.w,undefined,'btn_cash_out')}
  if(screen==='blind'){for(const b of['small','big','boss']){const r=R('blind_'+b);if(!r)continue;const stt=(v.blinds&&v.blinds[b]&&v.blinds[b].state)||'Upcoming',on=stt==='Select';
      fillR(d,r.x,r.y,r.w,r.h,on?PANEL2:PANEL);fillR(d,r.x,r.y,r.w,1,on?P.a:GUIDE);
      const sel=R('btn_select_'+b);if(sel)btnBox(d,sel,on?P.a:stt==='Defeated'?P.g:stt==='Skipped'?P.G:PANEL2,stt==='Defeated'?'+':stt==='Skipped'?'-':'',P.w,F35,'btn_select_'+b);
      const sk=R('btn_skip_'+b);if(sk&&on)btnBox(d,sk,P.r,'>',P.w,F35,'btn_skip_'+b);
      const ch=v.blinds&&v.blinds[b]&&v.blinds[b].sprite;if(ch)blitC(d,ch,ctr(r.x,r.w,12),r.y+Math.min(r.h-16,Math.round(r.h*0.25)));
      const tg=v.blinds&&v.blinds[b]&&v.blinds[b].target;if(tg){const t=fit(tg,r.w-2);ntext(d,t,ctr(r.x,r.w,textW(t,F35)),Math.min(r.y+r.h-6,r.y+Math.round(r.h*0.25)+18),F35,1,P.r)}}}}
// ================= in-canvas tooltips =================
// lines: [[text, colour], ...]; text is wrapped to `max` chars. Anchored under (or above) a 12x16 cell, clamped to the canvas.
function tipLines(lines,max=26){const out=[];for(const[t,c]of lines)for(const l of wrap(String(t).toUpperCase(),max))out.push([l,c]);return out}
function drawTip(d,ax,ay,lines){if(!lines.length)return;const w=Math.max(...lines.map(([t])=>textW(t,F35)))+4,h=lines.length*6+3;
  let x=Math.max(0,Math.min(d.w-w,ax+6-Math.floor(w/2))),y=ay+17;if(y+h>d.h)y=ay-h-1;y=Math.max(0,Math.min(d.h-h,y));
  fillR(d,x,y,w,h,P.a);fillR(d,x+1,y+1,w-2,h-2,PANEL);lines.forEach(([t,c],i)=>ntext(d,t,x+2,y+2+i*6,F35,1,c||P.c,PANEL))}
// topmost object whose current (animated) 12x16 cell contains (lx,ly); objs need x,y,z (dy optional)
function hitObj(objs,lx,ly){let best=null;for(const o of objs){const y=o.y+(o.dy||0);if(lx>=o.x&&lx<o.x+12&&ly>=y&&ly<y+16&&(!best||(o.z??0)>=(best.z??0)))best=o}return best}
// ================= per-phase event pacing =================
// Multiplies the event clock per screen: 1/8 means event gaps 8x longer than in a round at the same speed setting.
// Minimum on-screen animation durations (ANIM.min) are not affected.
const PHASE_SPEED={round:1,shop:1/8,pack:1/8,blind_select:1/8,cash_out:1/4};
const PHASE_KEY={round:'round',shop:'shop',pack:'pack',blind:'blind_select',blind_select:'blind_select',cash:'cash_out',cash_out:'cash_out'};
const phaseGap=(gapMs,speed,phase)=>gapMs/(Math.max(1e-6,speed)*(PHASE_SPEED[PHASE_KEY[phase]||phase]??1));

// ================= card flips =================
// Flip = nearest-upscale the 12x16 sprite by FLIP.U, scale x by |cos t| (plus a slight y squash) about the centre at that
// resolution, swap faces at the halfway point, then come back down to 12x16 with smart nearest (or plain nearest): no blends.
// Frames are quantised (FLIP.frames per flip) and cached, so only cards mid-flip cost anything, and only once per frame step.
const FLIP={U:8,frames:10,squash:.08,hires:false,smart:true};
const UPC=new WeakMap();
function upscale(s,U){let m=UPC.get(s);if(!m)UPC.set(s,m=new Map());if(!m.has(U)){const o=mk(s.w*U,s.h*U);for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++)o.p[y*o.w+x]=s.p[((y/U)|0)*s.w+((x/U)|0)];m.set(U,o)}return m.get(U)}
function flipXform(src,k){const U=FLIP.U,a=k/FLIP.frames*Math.PI,sx=Math.abs(Math.cos(a)),sy=1-FLIP.squash*Math.sin(a),o=mk(src.w,src.h),cx=src.w/2,cy=src.h/2;
  if(sx<1e-3)return o;for(let y=0;y<o.h;y++){const Y=Math.floor(cy+(y+.5-cy)/sy);if(Y<0||Y>=src.h)continue;for(let x=0;x<o.w;x++){const X=Math.floor(cx+(x+.5-cx)/sx);if(X>=0&&X<src.w)o.p[y*o.w+x]=src.p[Y*src.w+X]}}return o}
const FLC=new WeakMap();
// one frame k of a flip from sprite a to sprite b (k in 0..FLIP.frames); hi=true returns the U-x image
function flipFrame(a,b,k,hi=false){const face=k*2<FLIP.frames?a:b;let m=FLC.get(face);if(!m)FLC.set(face,m=new Map());const key=k+'|'+FLIP.U+'|'+hi+'|'+FLIP.smart;
  if(!m.has(key)){const big=flipXform(upscale(face,FLIP.U),k);m.set(key,hi?big:rounded(FLIP.smart?smartDown(big,face.w,face.h,.15):down(big,face.w,face.h)))}return m.get(key)}
// start a flip to `to` ('front'|'back'), optionally after delayMs (real ms)
function animFlip(o,to,speed,delayMs=0,now=performance.now()){if(!o)return;if(o.flip&&o.flip.to===to)return;if(!o.flip&&(o.face||'front')===to)return;
  o.flip={from:o.flip?o.flip.to==='front'?'back':'front':(o.face||'front'),to,t0:now+delayMs,dur:adur('flip',speed)}}
// sprite to draw for o right now; in hi-res mode a mid-flip card goes to HIRES (drawn by the page at device scale) and null comes back
const HIRES=[];
function faceSprite(o,front,back,now=performance.now()){const f=o.flip;
  if(!f||now<f.t0){const face=f?f.from:(o.face||'front');return face==='back'?back:front}
  const u=Math.min(1,(now-f.t0)/f.dur),k=Math.min(FLIP.frames,Math.round(u*FLIP.frames)),a=f.from==='back'?back:front,b=f.to==='back'?back:front;
  if(k===0||k===FLIP.frames)return k?b:a;
  if(FLIP.hires){HIRES.push({img:flipFrame(a,b,k,true),x:o.x,y:o.y+(o.dy||0)});return null}
  return flipFrame(a,b,k)}
// ================= short one-line tooltips =================
// c: a replay card dict ({card:'S_K', key, edition, seal, eternal, rental, perishable}); name(key) -> display name
const SUIT_CH={S:'♠',H:'♥',D:'♦',C:'♣'},ENH_SHORT={m_bonus:'BONUS',m_mult:'MULT',m_wild:'WILD',m_glass:'GLASS',m_steel:'STEEL',m_stone:'STONE',m_gold:'GOLD',m_lucky:'LUCKY'};
const ED_SHORT={foil:'FOIL',holo:'HOLO',holographic:'HOLO',polychrome:'POLY',negative:'NEGATIVE'};
function shortTip(c,name=k=>k){if(!c)return'';if(c.facing==='back')return'FACE DOWN';const parts=[];
  if(c.card){const[su,r]=c.card.split('_');parts.push((r==='T'?'10':r)+SUIT_CH[su]);if(c.key&&ENH_SHORT[c.key])parts.push(ENH_SHORT[c.key])}else parts.push(name(c.key));
  if(c.edition)parts.push(ED_SHORT[String(c.edition).toLowerCase()]||String(c.edition).toUpperCase());
  if(c.card&&c.seal)parts.push(String(c.seal).toUpperCase()+' SEAL');
  if(c.eternal)parts.push('ETERNAL');if(c.perishable)parts.push('PERISH '+(c.perish_tally??''));if(c.rental)parts.push('RENTAL');if(isDebuffed(c))parts.push('DEBUFFED');
  return parts.join(' · ').toUpperCase()}

// ================= joker stickers (eternal / perishable / rental) =================
// Drawn as a full-cell overlay on the card's front, so they move, flip and dim with it.
const STICKERS=['eternal','perishable','rental'];
let STK_SRC=null,STK_SPR={};
function stickerSprite(k){if(STK_SRC!==PACK){STK_SRC=PACK;STK_SPR={}}return STK_SPR[k]??=packCell(k+'_sticker')}
const STKC=new WeakMap();
function withStickers(s,c){if(!s||!c)return s;const on=STICKERS.filter(k=>c[k]);if(!on.length)return s;const key=on.join('|')+'|'+(STK_SRC===PACK);
  let m=STKC.get(s);if(!m)STKC.set(s,m=new Map());if(m.has(key))return m.get(key);
  const o=mk(s.w,s.h);o.p.set(s.p);for(const k of on){const t=stickerSprite(k),ox=Math.floor((s.w-t.w)/2),oy=Math.floor((s.h-t.h)/2);
    for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++){const v=t.p[y*t.w+x],X=x+ox,Y=y+oy;if((v>>>24)>=128&&X>=0&&Y>=0&&X<o.w&&Y<o.h)o.p[Y*o.w+X]=v}}
  m.set(key,o);return o}
// a perishable joker whose counter has run out is debuffed (the replay's debuff flag also covers boss-blind debuffs)
const isDebuffed=c=>!!c&&(c.debuff===true||(c.perishable&&c.perish_tally===0));
// debuffed card: 1-px red X corner to corner across the card's opaque box, drawn over the (already dimmed) card.
// (The local sheet's overlay_debuff cell is a flat auto-averaged fill, not a cross, so it isn't used.)
const XC=new WeakMap();
function crossed(s){if(!s)return s;if(XC.has(s))return XC.get(s);let x0=s.w,y0=s.h,x1=-1,y1=-1;
  for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++)if((s.p[y*s.w+x]>>>24)>=128){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const o=mk(s.w,s.h);o.p.set(s.p);if(x1>=0){const W=x1-x0,H=y1-y0;for(let y=0;y<=H;y++){const t=Math.round(y*W/H);o.p[(y0+y)*s.w+x0+t]=P.r;o.p[(y0+y)*s.w+x1-t]=P.r}}
  XC.set(s,o);return o}

// ================= pack table colours =================
// From the game's pack-opening background colours (base, contrast colour); drawn as a flat 2-tone checker:
// base and a 25% step toward the contrast colour. Tweened per channel, one flat colour pair per frame.
const PACK_BG={arcana:['#8867a5','#2c3536'],celestial:['#374244','#2c3536'],spectral:['#4584fa','#2c3536'],standard:['#2c3536','#fe5f55'],buffoon:['#ff9a00','#374244']};
const packKind=k=>((/^p_(arcana|celestial|spectral|standard|buffoon)/.exec(k||'')||[])[1])||null;
const rgbOf=c=>[c&255,(c>>8)&255,(c>>16)&255];
const u32rgb=([r,g,b])=>((255<<24)|(b<<16)|(g<<8)|r)>>>0;
const mixC=(a,b,t)=>{const A=rgbOf(a),B=rgbOf(b);return u32rgb(A.map((v,i)=>Math.round(v+(B[i]-v)*t)))};
function feltPair(kind){const p=PACK_BG[kind];if(!p)return[FELT1,FELT2];const a=u32(p[0]),b=u32(p[1]);return[a,mixC(a,b,.25)]}
// st: {cur:[c1,c2], from, to, t0, dur}; returns the pair to draw now
function bgNow(st,target,speed,now=performance.now()){if(!st.cur){st.cur=target;st.to=target}
  if(st.to[0]!==target[0]||st.to[1]!==target[1]){st.from=bgNow(st,st.to,speed,now);st.to=target;st.t0=now;st.dur=adur('bg',speed)}
  if(!st.from)return st.to;const u=Math.min(1,(now-st.t0)/st.dur);if(u>=1){st.from=null;return st.to}
  return[mixC(st.from[0],st.to[0],u),mixC(st.from[1],st.to[1],u)]}
const bgBusy=st=>!!st.from;
// ================= non-scoring played cards =================
// Played cards outside the scoring hand sit NONSCORE.drop px lower and are blended NONSCORE.dim toward the felt colour
// (exact per-pixel mix, cached per sprite and felt colour; transparent pixels stay transparent).
const NONSCORE={drop:2,dim:.35};
const DIMC=new WeakMap();
function dimmed(s,toward){if(!s)return s;let m=DIMC.get(s);if(!m)DIMC.set(s,m=new Map());const k=toward+'|'+NONSCORE.dim;
  if(!m.has(k)){const o=mk(s.w,s.h);for(let i=0;i<s.p.length;i++){const v=s.p[i];o.p[i]=(v>>>24)>=128?mixC(v,toward,NONSCORE.dim):v}m.set(k,o)}return m.get(k)}
// played-slot indices that score, from a rich-replay trace ([kind, at, effect, value]); falls back to cards with chip events
function scoringSlots(trace){const s=new Set(),c=new Set();for(const[k,at,e]of trace)if(k==='played'){if(e==='scoring')s.add(at);if(e==='chips')c.add(at)}return s.size?s:c}
