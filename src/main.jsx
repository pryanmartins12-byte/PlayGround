import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

const bodies=[
 ['Ceres',487,23,'Dwarf planet','rock','solar'],['Moon',3475,11,'Natural satellite','rock','solar'],['Mercury',4879,17,'Planet','rock','solar'],['Mars',6779,21,'Planet','rock','solar'],['Venus',12104,34,'Planet','rock','solar'],['Earth',12742,36,'Planet','blue','solar'],['Neptune',49244,82,'Planet','ice','solar'],['Uranus',50724,84,'Planet','ice','solar'],['Saturn',116460,140,'Planet','saturn','solar'],['Jupiter',139820,158,'Planet','jupiter','solar'],['Sun',1392700,360,'Star','sun','solar'],
 ['Sirius B',11980,34,'White dwarf','sirius','stars'],['Proxima Centauri',223000,180,'Red dwarf','red','stars'],['Alpha Centauri B',1138000,350,'Star','orange','stars'],['Alpha Centauri A',1233000,370,'Star','gold','stars'],['Sirius A',2380000,430,'Star','blue','stars'],['Pollux',10800000,860,'Giant star','orange','stars'],['Aldebaran',44500000,1250,'Red giant','orange','stars'],['Arcturus',35500000,1120,'Red giant','orange','stars'],['Rigel',78000000,1520,'Blue supergiant','blue','stars'],['Betelgeuse',1230000000,2050,'Red supergiant','red','stars'],['Deneb',203000000,1700,'Blue supergiant','blue','stars'],['Vega',39700000,1180,'Star','white','stars'],['Pistol Star',219000000,1780,'Hypergiant','blue','stars'],['WOH G64',1600000000,2250,'Red hypergiant','red','stars'],['UY Scuti',2350000000,2520,'Red supergiant','red','stars'],['Stephenson 2-18',2140000000,2460,'Red supergiant','red','stars'],['VY CMa',1980000000,2400,'Red hypergiant','red','stars'],
 ['Mimas',396,10,'Moon','rock','moon'],['Enceladus',504,13,'Moon','ice','moon'],['Tethys',1066,28,'Moon','ice','moon'],['Dione',1123,30,'Moon','rock','moon'],['Rhea',1528,38,'Moon','rock','moon'],['Iapetus',1469,36,'Moon','rock','moon'],['Titan',5150,86,'Moon','moon','moon'],['Ganymede',5268,88,'Moon','moon','moon'],['Callisto',4821,82,'Moon','rock','moon'],['Io',3643,68,'Moon','io','moon']
].map(([name,diameter,px,kind,color,category])=>({name,diameter,px,kind,color,category}));

const exoplanets=[
 ['Kepler-10 b',15592],['HD 209458 b',18100],['HR 8799 b',178000],['WASP-12b',169000],['HAT-P-32b',216000],['KELT-1b',191000],['Ditscher-7b',220000],['HD 100546 b',310000],['ROXs 42Bb',248000],['HD 106906 b',328000]
].map(([name,diameter],i)=>({name,diameter,px:[38,42,58,64,72,78,84,92,98,104][i],kind:'Exoplanet',color:'exoplanet',category:'exo'}));

const all=[...bodies,...exoplanets,
 {name:'Theia',diameter:6500,px:20,kind:'Hypothetical planet',color:'rock',category:'solar'},
 {name:'Pluto',diameter:2376,px:14,kind:'Dwarf planet',color:'moon',category:'solar'},
 {name:'Eris',diameter:2326,px:14,kind:'Dwarf planet',color:'ice',category:'solar'},
 {name:'Makemake',diameter:1430,px:9,kind:'Dwarf planet',color:'rock',category:'solar'},
 {name:'Vulcan',diameter:2000,px:13,kind:'Hypothetical planet',color:'rock',category:'solar'},
 {name:'Quasi-star',diameter:6500000000,px:2800,kind:'Hypothetical star',color:'sun',category:'stars'}
];

function Planet({b,selected,onClick,scale,compact=false}){
 const px=Math.max(compact?3:5, Math.pow(b.diameter/4879,scale)* (compact?5:8));
 const style={width:px,height:px};
 return <button className={`planet ${b.color} ${selected?'selected':''}`} style={style} onClick={()=>onClick(b)} title={`${b.name} — ${b.diameter.toLocaleString()} km`}><i/></button>
}

function App(){
 const [category,setCategory]=useState('all');
 const [scale,setScale]=useState(.55);
 const [selected,setSelected]=useState(all.find(x=>x.name==='Earth'));
 const [query,setQuery]=useState('');
 const [zoom,setZoom]=useState(1);
 const [mode,setMode]=useState('absolute');
 const [game,setGame]=useState(false);
 const [score,setScore]=useState(0);
 const [guess,setGuess]=useState(null);
 const [gameTarget,setGameTarget]=useState(all.find(x=>x.name==='Saturn'));
 const filtered=useMemo(()=>all.filter(b=>(category==='all'||b.category===category)&&(b.name.toLowerCase().includes(query.toLower)) ).slice(0,category==='all'?80:100),[category,query]);
 const largest=Math.max(...filtered.map(b=>b.diameter));
 const display=filtered.map(b=>({...b,px:mode==='relative'?Math.max(7,(b.diameter/largest)*220):b.px||Math.max(5,Math.pow(b.diameter/4879,scale)*8)}));
 const startGame=()=>{setGame(true);setScore(0);setGuess(null);const candidates=all.filter(b=>['planet','dwarf planet','natural satellite','moon'].some(k=>b.kind.toLowerCase().includes(k)));setGameTarget(candidates[Math.floor(Math.random()*candidates.length)])};
 const options=['Jupiter','Saturn','Earth','Neptune'].sort(()=>Math.random()-.5);
 return <div className="app">
  <header><div className="brand"><div className="mark">◉</div><div><b>COSMIC <em>SCALE</em></b><small>CELESTIAL ATLAS • 2026</small></div></div>
   <div className="top-actions"><button className="icon-btn">⌘</button><button className="icon-btn">◫</button><button className="icon-btn">↗</button></div>
  </header>
  <aside>
   <div className="search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search celestial objects..."/></div>
   <div className="catalog-head"><span>CATALOG</span><b>{filtered.length}</b></div>
   <div className="tabs"><button className={category==='all'?'active':''} onClick={()=>setCategory('all')}>ALL</button><button className={category==='solar'?'active':''} onClick={()=>setCategory('solar')}>SYSTEM</button><button className={category==='stars'?'active':''} onClick={()=>setCategory('stars')}>STARS</button><button className={category==='moon'?'active':''} onClick={()=>setCategory('moon')}>MOONS</button></div>
   <div className="list">{filtered.map(b=><button key={b.name} className={selected?.name===b.name?'current':''} onClick={()=>setSelected(b)}><span className={`dot ${b.color}`}/><div><b>{b.name}</b><small>{b.diameter.toLocaleString()} KM</small></div><span className="arrow">›</span></button>)}</div>
  </aside>
  <main>
   <div className="toolbar"><div><span className="live"><i/> LIVE 3D SCALE</span></div><div className="scale-toggle"><button className={mode==='absolute'?'on':''} onClick={()=>setMode('absolute')}>LOG</button><button className={mode==='relative'?'on':''} onClick={()=>setMode('relative')}>RELATIVE</button></div></div>
   <section className="viewport">
    <div className="stars-bg"/><div className="grid-bg"/><div className="axis axis-y"/><div className="axis axis-x"/><div className="baseline"/>
    <div className="world" style={{transform:`scale(${zoom})`}}>{display.map(b=><div className="object-wrap" key={b.name} style={{width:b.px,height:b.px}}><Planet b={b} selected={selected?.name===b.name} onClick={setSelected} scale={scale} compact={false}/><label>{b.name}</label></div>)}</div>
    <div className="zoom"><button onClick={()=>setZoom(z=>Math.min(2,z+.15))}>＋</button><button onClick={()=>setZoom(z=>Math.max(.55,z-.15))}>−</button><button onClick={()=>setZoom(1)}>⌖</button></div>
   </section>
   <div className="bottom-scale"><span>EARTH RADIUS</span><div><i/><i/><i/><i/><i/></div><span>{largest>100000000?'EXPONENTIAL VIEW':'LINEAR VIEW'}</span></div>
  </main>
  <section className="details">
   {selected&&<><div className="detail-orbit"><div className={`hero ${selected.color}`}/><div className="orbit-ring"/></div>
    <div className="detail-name"><small>{selected.kind.toUpper?.()||selected.kind.toUpperCase()}</small><h2>{selected.name}</h2></div>
    <div className="stats"><div><small>DIAMETER</small><b>{selected.diameter.toLocaleString()}</b><span>KM</span></div><div><small>EARTHS</small><b>{(selected.diameter/12742).toFixed(selected.diameter>127420?1:2)}×</b></div></div>
    <div className="compare"><span>SIZE COMPARISON</span><div className="bar"><i style={{width:`${Math.min(100,(selected.diameter/2500000)*100)}%`}}/></div><div className="compare-nums"><b>0</b><b>EARTH</b><b>{selected.diameter>127420?'HUGE':'SMALL'}</b></div></div>
    <button className="quiz-btn" onClick={startGame}><span>◎</span> START SCALE CHALLENGE</button></>}
  </section>
  {game&&<div className="modal"><div className="quiz"><button className="close" onClick={()=>setGame(false)}>×</button><small>SCALE CHALLENGE • SCORE {score}</small><h2>Which one is <em>{gameTarget.name}</em>?</h2><div className="quiz-orbit">{options.map(n=>{const b=all.find(x=>x.name===n);return b?<button key={n} onClick={()=>{if(n===gameTarget.name){setScore(s=>s+1);setGuess('correct')}else setGuess('wrong')}}><div className={`quiz-ball ${b.color}`}/><b>{n}</b></button>:null})}</div>{guess&&<div className={`result ${guess}`}>{guess==='correct'?'Perfect scale! +1':'Not this one — try another!'}</div>}<button className="next" onClick={()=>{setGuess(null);const cs=all.filter(b=>b.kind==='Planet'||b.kind==='Dwarf planet');setGameTarget(cs[Math.floor(Math.random()*cs.length)])}}>NEXT OBJECT →</button></div></div>}
 </div>
}

createRoot(document.getElementById('root')).render(<App/>);