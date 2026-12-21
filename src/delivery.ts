// AI-004. State is the cell alone. Display paths never enter action selection.
export const directions=['上','下','左','右']
export const arrows=['↑','↓','←','→']
export const maps={
  town:['S....','.###.','...#.','.#...','D#..G'],
  cliff:['.....','.....','S...G','#!!!#']
}
export type Settings={
  map:keyof typeof maps;seed:number;interval:number
  epsilon:number;epsilonMin:number;decay:number;alpha:number;alphaMin:number;gamma:number
}
export const defaults:Settings={map:'town',seed:42,interval:10,epsilon:1,epsilonMin:.05,decay:100,alpha:.5,alphaMin:.05,gamma:.9}
export const limit=1000,stepLimit=100,tests=20
export const methods=['Q学習','SARSA']
export const starts=['ゼロ','ランダム']
export function valid(s:Settings){
  const whole=(v:number,max:number)=>Number.isInteger(v)&&v>=1&&v<=max
  return (s.map==='town'||s.map==='cliff')&&Number.isInteger(s.seed)&&s.seed>=0&&s.seed<=999999&&
    whole(s.interval,limit)&&whole(s.decay,limit)&&
    [s.alpha,s.alphaMin,s.epsilon,s.epsilonMin,s.gamma].every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&
    s.alphaMin>0&&s.alphaMin<=s.alpha&&s.epsilonMin>0&&s.epsilonMin<=s.epsilon
}
export function boardFor(map:Settings['map']){
  const tiles=maps[map].join('')
  const start=tiles.indexOf('S'),goal=tiles.indexOf('G')
  const moves=Array.from(tiles,(tile,i)=>[i-5,i+5,i%5?i-1:-1,i%5===4?-1:i+1]
    .map(j=>'S.'.includes(tile)&&tiles[j]&&tiles[j]!=='#'?j:-1))
  const actions=moves.map(row=>row.flatMap((j,a)=>j===-1?[]:[a]))
  // Shortest distance is a reference for scoring only.
  const steps=Array(tiles.length).fill(Infinity)
  steps[start]=0
  const queue=[start]
  for(const i of queue)for(const a of actions[i]){
    const j=moves[i][a]
    if(!Number.isFinite(steps[j])){steps[j]=steps[i]+1;queue.push(j)}
  }
  return {tiles,start,goal,moves,actions,shortest:steps[goal],height:maps[map].length}
}
export type Board=ReturnType<typeof boardFor>
export const coord=(s:number)=>'('+(s%5+1)+', '+(Math.floor(s/5)+1)+')'
export const fmt=(n:number)=>String(Number(n.toFixed(3)))

// Index random draws by episode and step so a longer trip never shifts the
// next trip's random sequence. Initialization and evaluation have separate streams.
function random(seed:number,index:number){
  let x=seed+Math.imul(index+1,0x6d2b79f5)|0
  x=Math.imul(x^(x>>>15),x|1)
  x^=x+Math.imul(x^(x>>>7),x|61)
  return ((x^(x>>>14))>>>0)/4294967296
}
export function policy(board:Board,q:number[],s:number,epsilon:number,seed:number,draw:number){
  const candidates=board.actions[s]
  const explore=epsilon>0&&random(seed,draw*2)<epsilon
  let best=-Infinity,count=0
  for(const a of candidates){
    const value=explore?0:q[4*s+a]
    if(value>best){best=value;count=1}
    else if(value===best)count++
  }
  let rank=Math.floor(random(seed,draw*2+1)*count)
  for(const a of candidates)if((explore||q[4*s+a]===best)&&rank--===0)return {a,explore}
  throw Error('移動できる方向がありません')
}
function reward(tile:string){
  return -1+(tile==='G'?100:tile==='D'||tile==='!'?-100:0)
}
export type Choice=ReturnType<typeof policy>
export type Transition={
  s:number;a:number;explore:boolean;to:number;r:number;next:Choice|null;future:number
  alpha:number;before:number;after:number;target:number;epsilon:number;visits:number
  round:number;step:number;total:number;outcome:string
}
export type Score={n:number;wins:number;optimal:number;steps:number;total:number}
export type Run={
  q:number[];visits:number[];first:number;path:number[];pending:Choice|null;last:Transition|null
  training:Score;reports:(Score & {round:number})[];sample:number[]
}
export type Experiment={settings:Settings;runs:Run[]}
export const empty=():Score=>({n:0,wins:0,optimal:0,steps:0,total:0})
export function createExperiment(settings:Settings):Experiment{
  if(!valid(settings))throw Error('条件を確認してください')
  const board=boardFor(settings.map)
  const runs=Array.from({length:4},(_,id)=>{
    const q=board.moves.flatMap((row,i)=>row.map((j,a)=>j<0||id%2===0?0:random(settings.seed^0x345ab,4*i+a)))
    return {q,visits:q.map(()=>0),first:0,path:[board.start],pending:null,last:null,training:empty(),reports:[],sample:[]}
  })
  return {settings:{...settings},runs}
}
export const epsilonAt=(cfg:Settings,n:number)=>n>=cfg.decay?cfg.epsilonMin:cfg.epsilon-(cfg.epsilon-cfg.epsilonMin)*(n/cfg.decay)
function record(score:Score,win:boolean,steps:number,total:number,shortest:number){
  score.n++
  if(win){score.wins++;if(steps===shortest)score.optimal++}
  score.steps+=steps;score.total+=total
}
// Greedy evaluation has no access to the training random stream or mutable state.
export function evaluate(board:Board,q:number[],seed:number,round:number){
  const score=empty()
  const sample=[board.start]
  for(let i=0;i<tests;i++){
    let s=board.start,total=0,steps=0
    while(steps<stepLimit&&board.actions[s].length){
      const {a}=policy(board,q,s,0,seed^0x75ca1,(round*tests+i)*stepLimit+steps)
      s=board.moves[s][a]
      total+=reward(board.tiles[s]);steps++
      if(i===0)sample.push(s)
    }
    record(score,s===board.goal,steps,total,board.shortest)
  }
  return {score,sample}
}
export function updateValue(before:number,r:number,gamma:number,future:number,alpha:number){
  const target=r+gamma*future
  return {target,after:before+alpha*(target-before)}
}
function advance(board:Board,cfg:Settings,run:Run,sarsa:boolean){
  const completed=run.training.n
  const epsilon=epsilonAt(cfg,completed)
  if(run.last?.outcome)run.path=[board.start]
  const s=run.path.at(-1)!
  const step=run.path.length
  const draw=completed*(stepLimit+1)+step-1
  const {a,explore}=run.pending??policy(board,run.q,s,epsilon,cfg.seed,draw)
  const to=board.moves[s][a],tile=board.tiles[to],r=reward(tile)
  const outcome=tile==='G'?'配達成功':tile==='D'?'行き止まり':tile==='!'?'崖に転落':step===stepLimit?'歩数上限':''
  const next=outcome?null:policy(board,run.q,to,epsilon,cfg.seed,draw+1)
  const future=!next?0:sarsa?run.q[4*to+next.a]:Math.max(...board.actions[to].map(b=>run.q[4*to+b]))
  const index=4*s+a,before=run.q[index],visits=++run.visits[index]
  const alpha=Math.max(cfg.alphaMin,cfg.alpha/Math.sqrt(visits))
  const {target,after}=updateValue(before,r,cfg.gamma,future,alpha)
  run.q[index]=after
  // SARSA must execute the same action it used for its TD target.
  run.pending=next
  run.path.push(to)
  const total=(step===1?0:run.last!.total)+r
  run.last={s,a,to,r,explore,epsilon,alpha,visits,next,future,before,after,target,round:completed+1,step,total,outcome}
  if(!outcome)return
  record(run.training,tile==='G',step,total,board.shortest)
  const n=run.training.n
  if(!run.first&&tile==='G'&&step===board.shortest)run.first=n
  if(n%cfg.interval===0||n===limit){
    const {score,sample}=evaluate(board,run.q,cfg.seed,n)
    run.reports.push({...score,round:n})
    run.sample=sample
  }
}

// Complete all four variants to the same training count. Switching the view
// mid-trip keeps each agent's pending action, visit counts and Q-values intact.
export function oneStep(exp:Experiment,board:Board,id:number){
  const selected=exp.runs[id]
  if(selected.training.n>=limit)return
  advance(board,exp.settings,selected,id>=2)
  if(selected.last?.outcome)trainTo(exp,board,selected.training.n)
}
export function trainTo(exp:Experiment,board:Board,target:number){
  const n=Math.min(limit,Math.floor(target))
  exp.runs.forEach((run,id)=>{
    while(run.training.n<n)advance(board,exp.settings,run,id>=2)
  })
}
