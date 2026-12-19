import React,{useState,useRef,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Pencil,Layers,Columns3,CalendarDays,ChartNoAxesCombined,Activity,Plus,Search,X,Menu,Check,ChevronLeft,ChevronRight,Calendar,Flag,Trash2,Folder} from 'lucide-react'

type Task={id:string,project:string,title:string,notes:string,owner:string,status:number,priority:string,date:string,tag:string,cover?:string}
type Workspace={boards?:Record<string,string[]>,projects:string[],tasks:Task[],events:{text:string,project:string,time:number}[]}
const defaults=['To do','In progress','In review','Done']
const priorities=['Low','Medium','High']
const tabs=['Board','Calendar','Progress','Activity']
const icons=[Columns3,CalendarDays,ChartNoAxesCombined,Activity]
const palette=['#8b83ff','#f89e63','#4bb8ae','#dc79b9','#7fa2ed']
const fmt=(date:Date)=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
const today=new Date()
const relative=(days:number)=>fmt(new Date(today.getFullYear(),today.getMonth(),today.getDate()+days))
const key='flow.workspace.v1'
const initials=(s:string)=>s.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
function Avatar({name}:{name:string}){
 return <span className="avatar" title={name} style={{background:palette[name.charCodeAt(0)%5]+'42'}}>{initials(name)}</span>
}
function seed():Workspace{
 const projects=['Website redesign','Orbit','Sole Society']
 const data:[string,string,string,string,number,number,string?,number?][]=[
 ['Define the visual direction','Design','Collect references for typography, colour and motion.','Daniel Abi',0,3,'iris'],
 ['Audit mobile navigation','Research','Check the menu on narrow screens.','Maya Cole',0,5],
 ['Draft homepage copy','Content','Write the headline and first call to action.','Ada James',0,7],
 ['Build the component library','Development','Create reusable buttons, inputs and cards.','Leo Park',1,2],
 ['Prototype the hero animation','Design','Explore transitions between the opening sections.','Daniel Abi',1,4,'sun'],
 ['Connect the contact form','Development','Validate required fields and display errors.','Leo Park',1,6],
 ['Test the checkout flow','QA','Verify totals, quantities and order confirmation.','Maya Cole',2,1],
 ['Review the colour palette','Design','Check contrast for text and buttons.','Ada James',2,2,'lagoon'],
 ['Complete user interviews','Research','Summarise the five interview sessions.','Ada James',3,-2],
 ['Map the site structure','Design','Group the primary pages and navigation.','Daniel Abi',3,-1],
 ['Test mobile rotation','QA','Try dragging Earth on a phone.','Daniel Abi',1,2,'iris',1],
 ['Review Saturn rings','Design','Check lighting and shadows.','Leo Park',0,5,'',1],
 ['Check bag persistence','QA','Reload with a saved size.','Maya Cole',2,2,'sun',2],
 ['Prepare new colourways','Design','Explore the next release.','Daniel Abi',0,7,'',2]]
 return {projects,events:[],tasks:data.map(([title,tag,notes,owner,status,day,cover,project=0],i)=>({title,tag,notes,owner,status,date:relative(day),priority:priorities[[2,1,0,2,1,0,2,1,1,0][i%10]],cover,project:projects[project],id:String(i)}))}
}
function initialize(){
 try{return JSON.parse(localStorage.getItem(key)||'null')||seed()}catch{return seed()}
}
function Modal({children,close}:{children:React.ReactNode,close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{ref.current?.showModal()},[])
 return <dialog ref={ref} onCancel={close}><button className="close" aria-label="Close" onClick={close}><X/></button>{children}</dialog>
}
function App(){
 const [db,setDb]=useState<Workspace>(initialize)
 const [project,setProject]=useState(db.projects[0])
 const [tab,setTab]=useState(0)
 const [search,setSearch]=useState('')
 const [filter,setFilter]=useState('')
 const [month,setMonth]=useState(new Date(today.getFullYear(),today.getMonth(),1))
 const [draft,edit]=useState<Task|null>(null)
 const [creating,setCreating]=useState(false)
 const [menu,setMenu]=useState(false)
 const [error,setError]=useState('')
 const [over,setOver]=useState(-1)
 const [deleting,setDeleting]=useState(false)
 const stages=Object.hasOwn(db.boards||{},project)?db.boards![project]:defaults
 const completed=stages.length-1
 const [stageIndex,setStageIndex]=useState<number|null>(null)
 const tasks=db.tasks.filter(t=>t.project===project)
 const visible=tasks.filter(t=>(!filter||t.priority===filter)&&[t.title,t.notes,t.owner,t.tag].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
 const owners=[...new Set(tasks.map(t=>t.owner))]
 const done=tasks.filter(t=>t.status===completed).length
 const percent=tasks.length?Math.round(done/tasks.length*100):0
 function save(next:Workspace,text:string,where=project){
  const updated={...next,events:[{text,project:where,time:Date.now()},...next.events].slice(0,500)}
  try{localStorage.setItem(key,JSON.stringify(updated));setError('')}catch{setError('Storage unavailable. Changes will last only for this session.')}
  setDb(updated)
 }
 useEffect(()=>{
  function refresh(e:StorageEvent){
   if(e.key===key&&e.newValue)setDb(JSON.parse(e.newValue))
  }
  window.addEventListener('storage',refresh)
  return ()=>window.removeEventListener('storage',refresh)
 },[])
 function changeProject(name:string){setProject(name);setTab(0);setMenu(false);setSearch('');setFilter('')}
 function openTask(t:Task){setDeleting(false);edit(t)}
 function newTask(status=0,date=relative(0)){
  openTask({id:'',title:'',notes:'',project,owner:'Daniel Abi',tag:'Design',priority:'Medium',date,status})
 }
 function commit(t:Task){
  if(!t.title.trim())return
  const clean={...t,title:t.title.trim(),owner:t.owner.trim()||'Unassigned',id:t.id||crypto.randomUUID()}
  const prior=db.tasks.find(x=>x.id===t.id)
  if(t.id&&!prior){edit(null);return}
  const next=prior?db.tasks.map(x=>x.id===t.id?clean:x):[clean,...db.tasks]
  const action=!prior?'Created ':prior.status!==clean.status?'Moved to '+stages[clean.status]+' · ':'Updated '
  save({...db,tasks:next},action+clean.title)
  edit(null)
 }
 function saveStage(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  const input=e.currentTarget.elements.namedItem('stage') as HTMLInputElement
  const name=input.value.trim()
  if(!name||stages.some((s,i)=>i!==stageIndex&&s.toLowerCase()===name.toLowerCase())){
   input.setCustomValidity('Choose a unique stage name.');input.reportValidity();return
  }
  const next=[...stages]
  const adding=stageIndex===-1
  if(adding)next.splice(completed,0,name)
  else next[stageIndex!]=name
  const updated=db.tasks.map(t=>adding&&t.project===project&&t.status===completed?{...t,status:completed+1}:t)
  save({...db,tasks:updated,boards:{...db.boards,[project]:next}},adding?'Added stage · '+name:'Renamed '+stages[stageIndex!]+' to '+name)
  setStageIndex(null)
  if(adding)requestAnimationFrame(()=>document.querySelector('.board')?.scrollTo({left:999999,behavior:'smooth'}))
 }
 function board(){
  return <div className="board" style={{gridTemplateColumns:"repeat("+stages.length+",var(--column))"}}>{stages.map((name,i)=>{
   const group=visible.filter(t=>t.status===i)
   return <section key={name} className={'column '+(over===i?'over':'')} onDragOver={e=>{e.preventDefault();setOver(i)}} onDrop={e=>{
    e.preventDefault();setOver(-1)
    const t=tasks.find(x=>x.id===e.dataTransfer.getData('text/plain'))
    if(t&&t.status!==i)commit({...t,status:i})
   }}>
   <div className="line"><i className={'dot status'+(i===completed?3:i%3)}/><b>{name}</b><span className="count">{group.length}</span><button className="rename" aria-label={'Edit stage '+name} title="Edit stage" onClick={()=>setStageIndex(i)}><Pencil/></button><button aria-label={'Add task to '+name} onClick={()=>newTask(i)}><Plus/></button></div>
   {group.map(t=><button key={t.id} className="task" draggable onDragStart={e=>e.dataTransfer.setData('text/plain',t.id)} onDragEnd={()=>setOver(-1)} onClick={()=>openTask(t)}>
    {t.cover&&<div className={'cover '+t.cover}/>}
    <div className="line"><small className={t.tag}>{t.tag}</small><span className={'priority '+t.priority}><Flag size={13}/>{t.priority}</span></div>
    <strong>{t.title}</strong><p>{t.notes}</p>
    <div className="meta"><Calendar size={14}/><span className={t.status!==completed&&t.date<fmt(today)?'late':''}>{new Date(t.date+'T12:00').toLocaleDateString('en-GB',{month:'short',day:'numeric'})}</span>{t.status===completed&&<Check size={16}/>}<Avatar name={t.owner}/></div>
   </button>)}
   <button className="add" onClick={()=>newTask(i)}><Plus size={16}/> Add task</button></section>
  })}</div>
 }
 function calendar(){
  const y=month.getFullYear(),m=month.getMonth(),offset=(month.getDay()+6)%7
  return <section className="sheet"><div className="line"><button aria-label="Previous month" onClick={()=>setMonth(new Date(y,m-1,1))}><ChevronLeft/></button>
  <h2>{month.toLocaleDateString('en',{month:'long',year:'numeric'})}</h2><button aria-label="Next month" onClick={()=>setMonth(new Date(y,m+1,1))}><ChevronRight/></button><button onClick={()=>setMonth(new Date(today.getFullYear(),today.getMonth(),1))}>Today</button></div>
  <div className="calendar">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><b key={d}>{d}</b>)}
  {Array.from({length:42},(_,i)=>{
   const day=new Date(y,m,i-offset+1),date=fmt(day)
   return <div key={date} className={day.getMonth()!==m?'outside':date===fmt(today)?'today':''}><button title={'Add task on '+date} onClick={()=>newTask(0,date)}>{day.getDate()}</button>
   {visible.filter(t=>t.date===date).map(t=><button className="event" key={t.id} onClick={()=>openTask(t)}>{t.title}</button>)}</div>
  })}</div></section>
 }
 function stats(){
  return <div className="stats"><section className="sheet"><h2>Project completion</h2><div className="ring" style={{background:'conic-gradient(#7152eb '+percent+'%,#eeeafa 0)'}}><b>{percent}%</b></div><p>{done} of {tasks.length} tasks completed</p></section>
  <section className="sheet"><h2>Tasks by stage</h2>{stages.map((name,i)=><div className="meter" key={name}>{name} · {tasks.filter(t=>t.status===i).length}<progress value={tasks.filter(t=>t.status===i).length} max={tasks.length||1}/></div>)}</section>
  <section className="sheet"><h2>Open tasks by owner</h2>{owners.map(name=><div className="person" key={name}><Avatar name={name}/>{name}<b>{tasks.filter(t=>t.owner===name&&t.status!==completed).length}</b></div>)}</section></div>
 }
 const history=db.events.filter(e=>e.project===project)
 return <div className={'workspace '+(menu?'menu':'')}>
 <aside><div className="brand"><Layers size={30}/>Flow</div><label>Workspace</label>
 {tabs.map((name,i)=>{const Icon=icons[i];return <button key={i} className={tab===i?'selected':''} onClick={()=>{setTab(i);setMenu(false)}}><Icon/>{name}</button>})}
 <label>Projects<button aria-label="New project" onClick={()=>setCreating(true)}><Plus/></button></label>
 {db.projects.map((p,i)=><button key={p} className={project===p?'selected':''} onClick={()=>changeProject(p)}><i className="square" style={{background:palette[i%5]}}/>{p}</button>)}
 <div className="profile"><Avatar name="Daniel Abi"/><div>Daniel Abi<span>Local workspace</span></div></div></aside>
 {menu&&<button aria-label="Close navigation" className="shade" onClick={()=>setMenu(false)}/>}
 <main><header><button className="toggle" aria-label="Menu" onClick={()=>setMenu(!menu)}><Menu/></button><Folder/> Projects <ChevronRight size={15}/><b>{project}</b></header>
 <div className="content">{error&&<p role="alert">{error}</p>}
 <div className="heading"><div><h1>{project}</h1><div className="summary"><div>{owners.slice(0,5).map(n=><Avatar name={n} key={n}/>)}</div>{done} of {tasks.length} complete <progress value={percent} max={100}/></div></div>
 <button className="primary" onClick={()=>newTask()}><Plus/> New task</button></div>
 <div className="toolbar"><h2>{tabs[tab]}</h2>{tab===0&&<button className="newstage" onClick={()=>setStageIndex(-1)}><Plus/>Add stage</button>}{tab<2&&<><div className="search"><Search/><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search tasks" aria-label="Search tasks"/></div><select aria-label="Filter by priority" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All priorities</option>{priorities.map(p=><option key={p}>{p}</option>)}</select></>}</div>
 {tab===0?board():tab===1?calendar():tab===2?stats():<section className="sheet">{!history.length&&<p>Task changes will appear here.</p>}{history.map((e,i)=><div className="log" key={i}><Activity/>{e.text}<time>{new Date(e.time).toLocaleString()}</time></div>)}</section>}
 </div></main>
 {stageIndex!==null&&<Modal close={()=>setStageIndex(null)}><h2>{stageIndex===-1?'Add stage':'Edit stage'}</h2>
 <form onSubmit={saveStage}><label>Stage name<input required name="stage" maxLength={32} defaultValue={stages[stageIndex]||''} onInput={e=>e.currentTarget.setCustomValidity('')}/></label>
 <p>{stageIndex===-1?'The new stage appears before '+stages[completed]+'.':stageIndex===completed?'Tasks in this stage count as completed.':'Tasks stay in this stage when you rename it.'}</p>
 <button className="primary">Save stage</button></form></Modal>}
 {creating&&<Modal close={()=>setCreating(false)}><h2>New project</h2><form onSubmit={e=>{
  e.preventDefault();const input=e.currentTarget.elements.namedItem('name') as HTMLInputElement
  const name=input.value.trim()
  if(!name||db.projects.some(p=>p.toLowerCase()===name.toLowerCase())){input.setCustomValidity('Enter a unique project name');input.reportValidity();return}
  save({...db,projects:[...db.projects,name]},'Created project',name);changeProject(name);setCreating(false)
 }}><label>Project name<input name="name" maxLength={50} required autoFocus onInput={e=>e.currentTarget.setCustomValidity('')}/></label><button className="primary">Create project</button></form></Modal>}
 {draft&&<Modal close={()=>edit(null)}><h2>{draft.id?'Edit task':'New task'}</h2>
 <form onSubmit={e=>{e.preventDefault();commit(draft)}}>
 <label>Task title<input autoFocus value={draft.title} maxLength={110} required pattern=".*\S.*" onChange={e=>edit({...draft,title:e.target.value})}/></label>
 <label>Description<textarea rows={3} value={draft.notes} onChange={e=>edit({...draft,notes:e.target.value})}/></label>
 <div className="fields"><label>Status<select value={draft.status} onChange={e=>edit({...draft,status:+e.target.value})}>{stages.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label>
 <label>Priority<select value={draft.priority} onChange={e=>edit({...draft,priority:e.target.value})}>{priorities.map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Owner<input list="owners" maxLength={42} value={draft.owner} onChange={e=>edit({...draft,owner:e.target.value})}/><datalist id="owners">{owners.map(n=><option key={n}>{n}</option>)}</datalist></label>
 <label>Due date<input type="date" required value={draft.date} onChange={e=>edit({...draft,date:e.target.value})}/></label>
 <label>Category<select value={draft.tag} onChange={e=>edit({...draft,tag:e.target.value})}>{['Design','Development','QA','Content','Research','Other'].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Cover<select value={draft.cover||''} onChange={e=>edit({...draft,cover:e.target.value})}><option value="">None</option><option value="iris">Iris</option><option value="sun">Sunset</option><option value="lagoon">Lagoon</option></select></label></div>
 <div className="actions">{draft.id&&<button type="button" className="late" onClick={()=>{if(!deleting){setDeleting(true);return}save({...db,tasks:db.tasks.filter(t=>t.id!==draft.id)},'Deleted '+draft.title);edit(null)}}><Trash2/>{deleting?'Confirm deletion':'Delete'}</button>}<button className="primary">{draft.id?'Save changes':'Create task'}</button></div>
 </form></Modal>}
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
