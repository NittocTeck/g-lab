import {generate} from './dataset'
self.onmessage = event=>{
  try {
    postMessage({result:generate(event.data, attempts=>postMessage({attempts}))})
  } catch(error){postMessage({error:(error as Error).message})}
}
