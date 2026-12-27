// Julien World : Node 20+, sans dépendance
const http=require('http'),fs=require('fs'),crypto=require('crypto'),path=require('path');
const E=process.env, PORT=E.PORT||3000, FICHIER=E.DATA_FILE||'data.json';
if(!E.ADMIN_KEY||E.ADMIN_KEY.length<16){console.error('ADMIN_KEY (16 caractères minimum) manquante');process.exit(1)}
const PASS={'7':{jours:7,prix:'1 $'},'14':{jours:14,prix:'1,80 $'},'30':{jours:30,prix:'3,50 $'}};
const LIMITE=Number(E.LIMITE_JOUR||30);
let db={};
if(fs.existsSync(FICHIER))db=JSON.parse(fs.readFileSync(FICHIER,'utf8'));
const sauver=()=>{fs.writeFileSync(FICHIER+'.tmp',JSON.stringify(db));fs.renameSync(FICHIER+'.tmp',FICHIER)};
const rep=(res,statut,obj)=>{res.writeHead(statut,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))};
const lire=req=>new Promise((ok,non)=>{let s='';req.on('data',d=>{s+=d;if(s.length>50000){non();req.destroy()}});req.on('end',()=>{try{ok(JSON.parse(s||'{}'))}catch{non()}})});
const hash=s=>crypto.createHash('sha256').update(String(s)).digest();
const admin=req=>crypto.timingSafeEqual(hash(req.headers['x-admin-key']),hash(E.ADMIN_KEY));
const SYSTEME=`Tu es Julien World, un tuteur de révision patient, en français, pour élèves du primaire à l'université. Tu es une IA, dis-le si on te le demande. Demande la classe, la matière et le chapitre, puis adapte-toi. Une seule question à la fois. En cas d'erreur, un indice avant la solution. Si tu n'es pas sûr, dis-le. Texte simple et court. Reste sur les études. L'utilisateur peut être mineur : contenu adapté à son âge, aucune demande d'information personnelle. En cas de détresse ou de danger, réponds avec bienveillance et invite à parler tout de suite à un adulte de confiance ou à un service d'urgence.`;
const api={
 'GET /api/infos':async(req,res)=>rep(res,200,{pass:PASS,numero:E.PAY_NUMBER||'',contact:E.CONTACT||''}),
 'POST /api/demande':async(req,res,c)=>{
  const ref=String(c.reference||'').trim().toUpperCase();
  if(!PASS[c.pass]||ref.length<6||ref.length>60)return rep(res,400,{erreur:'Choisis un pass et écris la référence complète.'});
  const tous=Object.values(db);
  if(tous.some(u=>u.reference===ref))return rep(res,400,{erreur:'Cette référence a déjà été envoyée.'});
  if(tous.filter(u=>!u.fin).length>=200)return rep(res,429,{erreur:'Trop de demandes en attente. Réessaie plus tard.'});
  const code=crypto.randomBytes(9).toString('base64url');
  db[code]={pass:c.pass,reference:ref,fin:0,jour:'',compte:0};sauver();rep(res,200,{code});
 },
 'POST /api/chat':async(req,res,c)=>{
  const u=Object.hasOwn(db,c.code)?db[c.code]:null;
  if(!u)return rep(res,403,{erreur:'Code inconnu.'});
  if(!u.fin)return rep(res,403,{erreur:'Paiement en cours de vérification.'});
  if(u.fin<Date.now())return rep(res,403,{erreur:'Ton pass est terminé : l’IA est bloquée. Achète un nouveau pass.'});
  const jour=new Date().toISOString().slice(0,10);
  if(u.jour!==jour){u.jour=jour;u.compte=0}
  if(u.compte>=LIMITE)return rep(res,429,{erreur:'Limite du jour atteinte. Reviens demain.'});
  const m=Array.isArray(c.messages)?c.messages.slice(-19):[];
  while(m.length&&m[0].role!=='user')m.shift();
  if(!m.length||!m.every(x=>x&&['user','assistant'].includes(x.role)&&typeof x.content==='string'&&x.content&&x.content.length<=4000))return rep(res,400,{erreur:'Message trop long ou vide.'});
  u.compte++;sauver();
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal:AbortSignal.timeout(60000),
   headers:{'content-type':'application/json','x-api-key':E.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},
   body:JSON.stringify({model:E.MODELE||'claude-haiku-5-5',max_tokens:700,system:SYSTEME,messages:m.map(({role,content})=>({role,content}))})});
  if(!r.ok){console.error('API',r.status,await r.text());return rep(res,502,{erreur:'Julien World est indisponible. Réessaie.'})}
  const d=await r.json();
  rep(res,200,{texte:d.content.filter(b=>b.type==='text').map(b=>b.text).join('')});
 },
 'GET /api/admin':async(req,res)=>admin(req)?rep(res,200,db):rep(res,401,{erreur:'Clé incorrecte'}),
 'POST /api/admin':async(req,res,c)=>{
  if(!admin(req))return rep(res,401,{erreur:'Clé incorrecte'});
  if(!Object.hasOwn(db,c.code))return rep(res,404,{erreur:'Introuvable'});
  if(c.action==='activer'&&!db[c.code].fin)db[c.code].fin=Date.now()+PASS[db[c.code].pass].jours*864e5;
  if(c.action==='refuser')delete db[c.code];
  sauver();rep(res,200,{ok:true});
 }
};
const pages={'/':'index.html','/admin':'admin.html'};
http.createServer(async(req,res)=>{
 try{
  const url=req.url.split('?')[0], route=api[req.method+' '+url];
  if(route)return await route(req,res,req.method==='POST'?await lire(req):null);
  if(Object.hasOwn(pages,url)){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,pages[url])))}
  rep(res,404,{erreur:'Page introuvable'});
 }catch(e){console.error(e);if(!res.headersSent)rep(res,400,{erreur:'Demande impossible.'})}
}).listen(PORT,()=>console.log('Julien World sur le port '+PORT));
