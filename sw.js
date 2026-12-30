// Un archivio per percorso. Cambiare versione a ogni rilascio.
const scope = new URL(self.registration.scope);
const prefix = 'musica-violino:' + scope.pathname + ':';
const cacheName = prefix + 'v9';
const files = ['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./Libreria-brani-violino.pdf','./24-temi-facili.pdf'];
const urls = new Set(files.map(path => new URL(path,scope).href));
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
    if(/^violino-v[1-5]$/.test(name)){
      const old=await caches.open(name);
      for(const req of await old.keys())if(urls.has(req.url))await old.delete(req);
      if(!(await old.keys()).length)await caches.delete(name);
    }
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  url.search='';url.hash='';
  if(!urls.has(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(url.href);
    if(cached){
      const range=event.request.headers.get('range');
      if(range&&url.pathname.endsWith('.pdf')){
        const match=/^bytes=(\d+)-(\d*)$/i.exec(range);
        if(match){
          const bytes=await cached.arrayBuffer(),n=bytes.byteLength,start=+match[1],end=match[2]?Math.min(n-1,+match[2]):n-1;
          if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
          return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':'application/pdf','Content-Range':'bytes '+start+'-'+end+'/'+n,'Accept-Ranges':'bytes','Content-Length':String(end-start+1)}});
        }
      }
      return cached;
    }
    const response=await fetch(event.request);
    if(response.status===200)await cache.put(url.href,response.clone());
    return response;
  })());
});
self.addEventListener('message',event=>{
  if(event.data!=='offline-status'||!event.ports[0])return;
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const entries=await Promise.all([...urls].map(url=>cache.match(url)));
    event.ports[0].postMessage(entries.every(Boolean));
  })());
});
