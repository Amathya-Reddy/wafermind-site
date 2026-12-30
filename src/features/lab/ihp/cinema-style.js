export const cinemaStyle = `
.cinema-launch{display:flex;align-items:center;gap:16px;padding:10px 14px;border-radius:14px;border:1px solid #295057;background:linear-gradient(105deg,#133a41,#0e1c2c 64%);margin-bottom:13px}
.cinema-launch strong{font-size:15px;font-weight:600}
.cinema-launch small{margin-left:auto}
#movie{display:flex;align-items:center;gap:9px;padding-inline:17px;min-height:42px}
#movieLength{font:12px var(--mono);opacity:.82}
#here{color:var(--mint);background:#0a272c;border-color:#2a5960;white-space:normal;text-align:left;min-height:42px}
#film{
 position:fixed;inset:0;z-index:2147483646;color:var(--ink);background:radial-gradient(ellipse at 35% 46%,#163649,#081624 53%,#050d16);
 display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;width:100%;height:100dvh;max-width:none;max-height:none;
 padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);overscroll-behavior:contain;
 --gap:clamp(12px,2.2vw,44px);--pad:clamp(10px,1.5vw,32px)
}
#film button,#film select{min-height:40px}
#film button:focus:not(:focus-visible),#machine:focus:not(:focus-visible){outline:none}
.film-head,.film-keys,.time-line,.lens-controls{display:flex;align-items:center;gap:10px}
.film-head{padding:14px var(--gap);border-bottom:1px solid #abcfff22;background:#05111b8c}
.reel{font-size:19px;font-weight:700;letter-spacing:-.04em;margin-right:auto}
.reel span{color:var(--mint);font-weight:450}
#chapter{color:var(--tone);min-width:0;font:500 14px var(--mono);max-width:45vw;background:#0a1929}
#shotStep,#operation,#field,.time-line,#track{font:13px var(--mono);color:#b5cfdf;font-variant-numeric:tabular-nums}
#shotStep{white-space:nowrap;margin-right:var(--gap)}
.film-scene{min-height:0;display:grid;grid-template-columns:minmax(0,1fr) clamp(310px,28vw,520px);padding:var(--pad) var(--gap);gap:var(--gap);position:relative}
.lens{display:grid;grid-template-rows:minmax(0,1fr) auto;min-width:0;min-height:0;background:radial-gradient(#97e7ff14 1px,transparent 1px) center/23px 23px}
.fab-stage{position:relative;min-height:0;min-width:0;overflow:hidden;border-radius:12px;background:radial-gradient(ellipse,#243950,#091622 87%)}
#bayName{position:absolute;z-index:1;top:11px;left:12px;max-width:calc(100% - 24px);padding:7px 10px;background:#05121dec;border:1px solid #d5edff42;color:#dceef6;font:clamp(10px,1.04vw,13px) var(--mono);border-radius:6px;pointer-events:none;white-space:pre-wrap}
#machine{display:block;width:100%;height:100%;min-height:0;min-width:0;touch-action:none;cursor:grab;user-select:none}
#machine:active{cursor:grabbing}
.lens-controls{justify-content:center;gap:6px;padding-top:7px}
#gesture{margin-right:auto;font-size:clamp(11px,1vw,14px)}
#camera{min-width:60px}
#less,#more{min-width:40px;font-size:18px;line-height:1}
.guide{display:flex;flex-direction:column;min-height:0;gap:clamp(12px,2.6vh,32px);justify-content:center;min-width:0}
#operation{display:block;letter-spacing:.08em;text-transform:uppercase;color:var(--tone)}
#toolName{font-size:clamp(25px,2.5vw,46px);letter-spacing:-.04em;line-height:1.07;margin:10px 0 14px}
#narration{font-size:clamp(16px,1.28vw,22px);line-height:1.48;color:#d2e2ef}
#magnify{position:relative;overflow:hidden;padding:0;width:100%;display:flex;flex-direction:column;flex-shrink:1;height:min(30dvh,20vw);background:#0c1e2e;border-radius:15px}
#field{padding:9px 12px;font-size:12px;color:var(--tone);text-align:left;width:100%}
#detailHint{position:absolute;right:9px;top:5px;color:#c4deed;font-weight:400;font-size:16px}
#detailMovie{width:100%;min-height:0;flex:1}
.film-note b{font-size:clamp(15px,1.2vw,18px);font-weight:550}
.film-note p{font-size:clamp(12px,1vw,15px);margin-top:5px;color:#9cb4c6}
#film.big-detail #magnify{position:absolute;inset:var(--pad) var(--gap);width:auto;height:auto;z-index:5;border-color:#629296}
.transport{background:#050d17df;border-top:1px solid #b4d5ff24;padding:9px var(--gap) 16px}
.time-line{min-width:0;gap:14px;font-size:12px}
#seek{--played:0%;accent-color:var(--mint);flex:1;min-width:0;cursor:pointer;appearance:none;height:30px;margin:0;background:linear-gradient(90deg,var(--mint) var(--played),#2a4153 var(--played)) center/100% 5px no-repeat}
#seek::-webkit-slider-thumb{appearance:none;border:2px solid #b3fcf2;background:var(--mint);width:15px;height:15px;border-radius:50%}
.film-keys{min-width:0;margin-top:5px;gap:8px}
#toggleMovie{width:95px}
#film #toggleMovie:hover{background:#91f6de;color:#062624}
#film #toggleMovie:focus-visible{outline-offset:3px}
#track{margin:0 auto 0 12px;color:#cee6f5}
#rate{margin-left:auto;font:14px var(--mono)}
@media(max-width:1000px){
 .cinema-launch strong{font-size:13px}
 .cinema-launch small,#gesture{display:none}
 .cinema-launch{justify-content:space-between}
 #track{font-size:11px}
 .guide{gap:12px}
}
@media(max-height:685px){
 .film-head{padding-block:6px}
 .transport{padding-block:1px 6px}
 .film-keys{margin-top:0}
 .film-note{display:none}
 #narration{font-size:14px}
 #toolName{font-size:22px;margin:5px 0}
}
@media(max-width:720px){
 .cinema-launch{gap:6px;padding:7px 9px}
 .cinema-launch strong{font-size:12px;line-height:1.35;max-width:205px}
 #movie{font-size:12px;padding-inline:10px;white-space:nowrap}
 #movieLength{display:none}
 .reel{display:none}
 #chapter{max-width:none;flex:1;padding-inline:6px;font-size:12px}
 #shotStep{font-size:11px;margin-right:0}
 #exitMovie span,#track{display:none}
 #exitMovie{font-size:12px;padding-inline:8px}
 .film-head{gap:7px}
}
@media(max-aspect-ratio:1/1),(max-width:680px) and (min-height:530px){
 .film-scene{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:16px}
 .film-head{padding-block:8px}
 .film-note{display:none}
 .guide{display:grid;grid-template-columns:minmax(0,1fr) 32%;gap:10px;align-items:center;min-height:158px}
 #magnify{height:min(16dvh,190px);max-height:100%;border-radius:9px}
 #field{font-size:10px;padding:6px}
 #detailHint{top:auto;bottom:0;background:#0c1e2edb;right:0;padding:0 5px}
 .big-detail #detailHint{top:0;bottom:auto}
 #operation{font-size:11px;letter-spacing:.035em}
 #toolName{font-size:clamp(19px,4.5vw,28px);margin:6px 0}
 #narration{font-size:clamp(13px,3.05vw,18px);line-height:1.39}
 .transport{padding-block:2px 9px}
 .film-keys{margin-top:1px}
 .lens-controls{justify-content:center}
 #gesture{display:block;font-size:10px;max-width:146px;line-height:1.35}
}
@media(max-width:375px){
 #gesture{display:none}
 #film .film-keys button,#film .film-keys select{padding-inline:8px}
 .film-keys{gap:4px}
 .film-scene{gap:8px}
 #shotStep{font-size:10px}
 #chapter{font-size:11px}
 .guide{grid-template-columns:minmax(0,1fr) 29%}
 #narration{font-size:12px}
 #field{font-size:9px}
}
@media(max-height:520px) and (orientation:landscape){
 #film{--pad:5px;--gap:10px}
 #film button,#film select{min-height:32px;font-size:12px;padding:4px 8px}
 .film-scene{grid-template-columns:minmax(0,1fr) 36%;grid-template-rows:minmax(0,1fr)}
 #machine{height:100%}
 #track{font-size:10px}
 .film-head{padding-block:4px}
 .guide{gap:6px;display:flex;justify-content:center;min-height:0}
 .film-note,#gesture,.reel{display:none}
 #toolName{font-size:17px;margin:4px 0}
 #operation,#field{font-size:10px}
 #narration{font-size:12px;line-height:1.32}
 #field{padding:3px 6px}
 #detailHint{top:0;font-size:12px}
 #film #magnify{max-height:110px;padding:0;border-radius:8px}
 #film.big-detail #magnify{max-height:none}
 .time-line{font-size:10px}
 #film #magnify{min-height:32px}
 #film .film-scene{grid-template-columns:minmax(0,1fr) minmax(228px,36%)}
 #seek{height:22px}
 #exitMovie{margin-left:auto}
 .transport{padding-bottom:3px}
}

#scope{font-size:12px;max-width:120px;padding-inline:6px;color:var(--mint)}
#operation{font-size:clamp(10px,1vw,13px);letter-spacing:.04em}
@media(max-width:1150px),(max-height:520px){#gesture{display:none}}
@media(max-width:410px),(max-height:520px){
 #film .lens-controls{gap:4px}
 #film .lens-controls button,#film .lens-controls select{padding-inline:6px;min-width:31px;font-size:11px}
 #film #camera{min-width:45px}
 #operation{font-size:10px;letter-spacing:.01em}
}

#stopAt{min-width:0;width:min(27vw,330px);text-overflow:ellipsis;color:#d9f2fa;font-size:13px}
#film #repeatShot{font:21px/1 system-ui;padding:0;width:41px}
.fine{display:flex;align-items:center;gap:12px;min-width:0;margin-left:auto;flex:1;max-width:405px}
#shotTime{flex:1;min-width:0;width:100%;margin:0;accent-color:var(--tone);cursor:pointer}
#shotClock{white-space:nowrap;color:#b5cfdf;font:11px var(--mono)}
#rate{margin-left:10px}
#track{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:29vw}
#toolName{font-size:clamp(23px,min(2.5vw,4.3vh),44px)}
#narration{font-size:clamp(14px,min(1.28vw,2.5vh),21px)}
.film-note p{line-height:1.46}
@media(max-width:1140px){
 .reel span,#shotStep{display:none}
 #chapter{max-width:38vw}
 #stopAt{width:32vw}
 #track{display:none}
}
@media(max-width:720px),(max-height:520px){
 #stopAt,#chapter{font-size:11px;flex:1;min-width:0;max-width:none;padding-inline:4px}
 .reel,#shotClock{display:none}
 #rate{margin-left:0}
 #film .film-keys{gap:5px}
 #film .film-keys button,#film .film-keys select{padding-inline:7px}
 #film #toggleMovie{width:62px;font-size:12px}
 #film #repeatShot{width:31px;font-size:18px}
 #film #rate{font-size:12px;max-width:71px}
 #toolName{font-size:clamp(17px,4.5vw,24px)}
 #narration{font-size:clamp(12px,3.3vw,16px)}
 .fine{min-width:40px}
}
@media(max-height:520px) and (orientation:landscape){#narration{font-size:12px}}
`
