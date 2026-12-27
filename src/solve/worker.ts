import { makePlan } from './methods'
self.onmessage = (e: MessageEvent) => {
  const { key, id, method, start } = e.data
  try { self.postMessage({ key, plan: makePlan(id, method, start) }) } catch (err) { self.postMessage({ key, error: String(err) }) }
}
